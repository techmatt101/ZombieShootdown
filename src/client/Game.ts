import { ui } from '../app';
import { Config } from '../config';
import { EngineEvent, EngineInput, GameMode, type Engine } from '../engine/Engine';
import { EngineCamera } from '../engine/EngineCamera';
import { ChunkBitmaps } from '../engine/ChunkBitmaps';
import { TextureRegistry, loadGameTextures } from '../engine/TextureRegistry';
import { createGpuContext } from '../core/render/gpu/GpuContext';
import { GpuRenderer } from '../core/render/GpuRenderer';
import { Canvas, HudCanvas } from '../lib/Canvas';
import { ActionToggle } from '../lib/controllers/ActionToggle';
import { GamepadAdaptor } from '../lib/controllers/GamepadAdaptor';
import { GamepadController } from '../lib/controllers/GamepadController';
import { InputAction } from '../lib/controllers/InputAction';
import { InputHandler } from '../lib/controllers/InputHandler';
import type { InputState } from '../lib/controllers/InputState';
import { MouseAndKeyboardAdaptor } from '../lib/controllers/MouseAndKeyboardAdaptor';
import { MouseAndKeyboardController } from '../lib/controllers/MouseAndKeyboardController';
import { Sound, SoundController } from '../lib/controllers/SoundController';
import { GameLoop } from '../lib/GameLoop';
import { byId } from '../lib/dom';
import { PerfStats } from '../lib/PerfStats';
import { loadImage, loadSound, whenAssetsLoaded } from '../lib/assets';
import { TaskCollection } from '../lib/TaskCollection';
import { tileAtlasOf } from '../world/tileAtlas';
import { Crosshair } from './Crosshair';
import { PerfOverlay } from './PerfOverlay';
import { paintEngineDebug } from './DebugView';

const EVENT_TYPE = 0;
const EVENT_A = 1;
const EVENT_B = 2;
const EVENT_C = 3;

export class Game {
    readonly engine : Engine;
    readonly mode : GameMode;
    loop : GameLoop;
    canvas : Canvas;
    hud : HudCanvas;
    input : InputHandler;
    inputState : InputState;
    sound : SoundController;
    renderer : GpuRenderer;
    camera : EngineCamera;
    textures = new TextureRegistry();
    chunkBitmaps : ChunkBitmaps;
    debugView : ActionToggle;
    levelSetupTasks : TaskCollection;
    perf = new PerfStats();
    #seed : number;
    #lifetime = new AbortController();
    #perfOverlay = new PerfOverlay(this.perf);
    #crosshair : Crosshair;
    #pointer = { x: 0, y: 0 };

    constructor(engine : Engine, seed : number, mode : GameMode) {
        this.engine = engine;
        this.mode = mode;
        this.#seed = seed;
        this.loop = new GameLoop((dt) => this.update(dt));

        this.canvas = new Canvas(byId<HTMLCanvasElement>('game'));
        this.hud = new HudCanvas(byId<HTMLCanvasElement>('hud'));
        this.camera = new EngineCamera(engine);
        this.#crosshair = new Crosshair(this.camera);
        this.renderer = new GpuRenderer();
        this.chunkBitmaps = new ChunkBitmaps(engine, this.textures, this.renderer, seed);

        this.sound = new SoundController(Config.sound);
        this.input = new InputHandler(this.signal);
        this.inputState = this.input.getState();

        const mouseAndKeyboardController = new MouseAndKeyboardController(this.canvas.element, this.signal);
        const gamepadController = new GamepadController();
        this.input.loadController(new GamepadAdaptor(gamepadController, this.camera));
        this.input.loadController(new MouseAndKeyboardAdaptor(mouseAndKeyboardController, this.camera));
        this.debugView = new ActionToggle(this.inputState, InputAction.TOGGLE_DEBUG, Config.debug);

        this.levelSetupTasks = new TaskCollection('Level Setup')
            .add('Renderer', async () => {
                await this.renderer.init(await createGpuContext(this.canvas.element), engine.exports.memorySize());
            })
            .add('Controllers', () => {
                this.input.load();
                gamepadController.loadKeyMappings(Config.gamepadKeyMappings);
                mouseAndKeyboardController.loadKeyMappings(Config.keyMappings);
                void loadSound('horror-ambient').then((audio) => {
                    audio.loop = true;
                    this.sound.load(Sound.AMBIENT, audio);
                    this.sound.play(Sound.AMBIENT);
                });
            })
            .add('World', async () => {
                const [tileColours, tileNormals] = await Promise.all([loadImage('tiles'), loadImage('tiles_n')]);
                const atlas = tileAtlasOf(tileColours, tileNormals);
                await loadGameTextures(this.textures, engine, atlas);
                await this.chunkBitmaps.start(atlas);
                engine.start(this.#seed, mode, this.canvas.center.x, this.canvas.center.y);
                this.camera.refresh();
                this.#handleEvents();
                await this.chunkBitmaps.whenIdle();
            });
    }

    get signal() {
        return this.#lifetime.signal;
    }

    update(dt : number) {
        this.perf.frame();

        this.perf.begin('update');
        this.input.update(dt);
        this.#sendInput();
        this.debugView.update();
        this.engine.step(dt);
        this.camera.refresh();
        this.#handleEvents();
        ui.update(dt);
        this.perf.end('update');

        this.perf.begin('render');
        this.renderer.paint(this.engine.readFrame(), this.textures, true);
        this.perf.end('render');

        const ctx = this.hud.context;
        this.hud.beginFrame();
        const isDebugViewOn = this.debugView.isOn;
        if (isDebugViewOn) {
            paintEngineDebug(ctx, this.engine, this.camera);
            ui.drawDebug(ctx);
        }

        ui.paint(ctx);
        this.#paintCrosshair(ctx);

        if (isDebugViewOn) {
            const exports = this.engine.exports;
            this.perf.count('entities', exports.entityCount());
            this.perf.count('chunks', exports.chunkCount());
            this.perf.count('chunks pending', this.chunkBitmaps.pendingCount);
            this.perf.count('collision pairs', exports.collisionPairs());
            this.perf.count('draw calls', this.renderer.drawCalls);
            this.perf.count('light points', exports.lightPoints());
            this.#perfOverlay.paint(ctx);
        }
    }

    #sendInput() {
        const engine = this.engine, input = this.inputState;
        engine.setInput(EngineInput.MOVE_X, input.movementCoordinates.x);
        engine.setInput(EngineInput.MOVE_Y, input.movementCoordinates.y);
        engine.setInput(EngineInput.AIM_X, input.directionCoordinates.x);
        engine.setInput(EngineInput.AIM_Y, input.directionCoordinates.y);
        engine.setInput(EngineInput.FIRE, input.isKeyDown(InputAction.ACTION_1) ? 1 : 0);
        engine.setInput(EngineInput.INTERACT, input.isKeyDown(InputAction.INTERACT) ? 1 : 0);
    }

    #paintCrosshair(ctx : CanvasRenderingContext2D) {
        const exports = this.engine.exports;
        if (exports.pointerShown() === 0) return;
        this.#pointer.x = exports.pointerWorldX();
        this.#pointer.y = exports.pointerWorldY();
        this.#crosshair.paint(ctx, this.#pointer);
    }

    #handleEvents() {
        const engine = this.engine;
        const count = engine.eventCount;
        let isOver = false;
        for (let i = 0; i < count; i++) {
            const type : EngineEvent = engine.eventField(i, EVENT_TYPE);
            const a = engine.eventField(i, EVENT_A), b = engine.eventField(i, EVENT_B), c = engine.eventField(i, EVENT_C);
            if (type === EngineEvent.CHUNK_LOADED) {
                this.chunkBitmaps.request(a, b, c);
            } else if (type === EngineEvent.CHUNK_UNLOADED) {
                this.chunkBitmaps.release(a);
            } else if (type === EngineEvent.WAVE_STARTED) {
                console.log(`WAVE ${a} HAS BEGUN! SPAWNED ${b} ZOMBIES`);
            } else if (type === EngineEvent.GAME_OVER) {
                isOver = true;
            }
        }
        engine.clearEvents();
        if (isOver) {
            this.end();
        }
    }

    onLoaded() {
        ui.loaded(this);
        this.loop.start();
    }

    end() {
        this.loop.pause();
        this.#lifetime.abort();
        this.sound.pauseAll();
        document.exitPointerLock?.();
        ui.gameOver({ score: this.engine.score, wave: this.mode === GameMode.WAVES ? this.engine.wave : undefined });
    }

    dispose() {
        this.loop.pause();
        this.#lifetime.abort();
        this.sound.stopAll();
        this.chunkBitmaps.stop();
        this.renderer.dispose();
    }

    async load() {
        await this.levelSetupTasks
            .add('Loading Resources', whenAssetsLoaded)
            .run();
        this.onLoaded();
    }
}
