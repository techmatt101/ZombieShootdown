import { InputHandler as ShellInputHandler } from 'apparatus/client/input/InputHandler';
import { ui } from '../app';
import { Config } from '../config';
import { EngineEvent, EngineInput, GameMode, type Engine } from '../engine/Engine';
import { EngineCamera } from '../engine/EngineCamera';
import { ChunkBitmaps } from '../engine/ChunkBitmaps';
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
import { byId } from '../lib/dom';
import { PerfStats } from '../lib/PerfStats';
import { loadImage, loadSound, whenAssetsLoaded } from '../lib/assets';
import { TaskCollection } from '../lib/TaskCollection';
import { tileAtlasOf } from '../world/tileAtlas';
import { GAME_IMAGES, GameImage, type ImageSizes, describeGameSprites, gameImageUrls } from './art/gameSprites';
import { Crosshair } from './Crosshair';
import { PerfOverlay } from './PerfOverlay';
import { paintEngineDebug } from './DebugView';
import { EngineLightFrame } from './render/EngineLightFrame';
import { FramePainter } from './render/FramePainter';
import { MaskPictures } from './render/MaskPictures';
import { SpritePictures } from './render/SpritePictures';
import { EngineHost } from './shell/EngineHost';
import { ZsControls, ZsInput } from './shell/ZsInput';
import { openZsShell, type ZsShellParts } from './shell/zsShell';
import type { ZsFrame } from './render/ZsFrame';

const EVENT_TYPE = 0;
const EVENT_A = 1;
const EVENT_B = 2;
const EVENT_C = 3;
const WORLD_LAYER = 0;

export class Game {
    readonly engine : Engine;
    readonly mode : GameMode;
    canvas : Canvas;
    hud : HudCanvas;
    input : InputHandler;
    inputState : InputState;
    sound : SoundController;
    camera : EngineCamera;
    pictures = new SpritePictures();
    chunkBitmaps : ChunkBitmaps;
    debugView : ActionToggle;
    levelSetupTasks : TaskCollection;
    perf = new PerfStats();
    #seed : number;
    #lifetime = new AbortController();
    #perfOverlay = new PerfOverlay(this.perf);
    #crosshair : Crosshair;
    #pointer = { x: 0, y: 0 };
    #parts : ZsShellParts | null = null;
    #framePainter : FramePainter | null = null;
    #masks : MaskPictures | null = null;

    constructor(engine : Engine, seed : number, mode : GameMode) {
        this.engine = engine;
        this.mode = mode;
        this.#seed = seed;

        this.canvas = new Canvas(byId<HTMLCanvasElement>('game'));
        this.hud = new HudCanvas(byId<HTMLCanvasElement>('hud'));
        this.camera = new EngineCamera(engine);
        this.#crosshair = new Crosshair(this.camera);
        this.chunkBitmaps = new ChunkBitmaps(engine, this.pictures, {
            hold: (picture, free, plane) => this.#shellParts.executor().hold(picture, free, plane),
            letGo: (picture) => this.#shellParts.executor().letGo(picture),
        }, seed);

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
                const parts = await openZsShell<ZsFrame, EngineHost, ZsInput, unknown>(this.canvas.element, this.pictures, {
                    inputRead: () => this.#inputRead(),
                    update: (dt) => this.#updateUi(dt),
                    beforePaint: () => this.perf.begin('render'),
                    painted: () => this.#painted(),
                }, await loadImage('vision'), gameImageUrls(), () => this.#gpuGone());
                if (parts === null) throw new Error('WebGPU is not supported');
                this.#parts = parts;
            })
            .add('Controllers', () => {
                gamepadController.loadKeyMappings(Config.gamepadKeyMappings);
                mouseAndKeyboardController.loadKeyMappings(Config.keyMappings);
                void loadSound('horror-ambient').then((audio) => {
                    audio.loop = true;
                    this.sound.load(Sound.AMBIENT, audio);
                    this.sound.play(Sound.AMBIENT);
                });
            })
            .add('World', async () => {
                const sizes = await imageSizes();
                describeGameSprites(this.pictures, engine, sizes);
                const [tileColours, tileNormals] = await Promise.all([loadImage(GameImage.TILES), loadImage(GameImage.TILE_NORMALS)]);
                await this.chunkBitmaps.start(tileAtlasOf(tileColours, tileNormals));
                engine.start(this.#seed, mode, this.canvas.center.x, this.canvas.center.y);
                this.camera.refresh();
                this.#attach();
                this.#handleEvents();
                await Promise.all([this.chunkBitmaps.whenIdle(), this.#shellParts.shell.picturesIn]);
            });
    }

    get signal() {
        return this.#lifetime.signal;
    }

    get loop() {
        return this.#shellParts.shell.loop;
    }

    get isLit() {
        return this.#framePainter?.isLit ?? true;
    }

    set isLit(isLit : boolean) {
        if (this.#framePainter !== null) this.#framePainter.isLit = isLit;
    }

    get isDrawnWhole() {
        const parts = this.#parts;
        return parts !== null && this.#framePainter !== null && parts.executor().counts.skipped === 0 && parts.painter().waiting === 0;
    }

    get hitches() {
        return this.#parts?.shell.hitches ?? null;
    }

    get #shellParts() : ZsShellParts {
        const parts = this.#parts;
        if (parts === null) throw new Error('The renderer is set up in the level setup');
        return parts;
    }

    #attach() {
        const parts = this.#shellParts;
        const shell = parts.shell;
        const input = new ShellInputHandler(new ZsInput(), shell.signal);
        input.loadController(new ZsControls(this.input));
        shell.attach(new EngineHost(this.engine, this.pictures.describedIds(), { beforeStep: () => {}, stepped: () => this.#stepped() }), input);
        input.load();
        const executor = parts.executor();
        const masks = this.#masks = new MaskPictures(this.engine.exports.memorySize(), executor);
        this.#framePainter = new FramePainter(parts.lighting, this.pictures, new EngineLightFrame(masks));
        shell.renderer.addWorldDrawing(WORLD_LAYER, this.#framePainter);
        executor.onHeldLost = () => this.chunkBitmaps.requestAllAgain();
    }

    #inputRead() {
        this.perf.frame();
        this.perf.begin('update');
        this.#sendInput();
        this.debugView.update();
    }

    #stepped() {
        this.camera.refresh();
        this.#handleEvents();
    }

    #updateUi(dt : number) {
        ui.update(dt);
        this.perf.end('update');
    }

    #painted() {
        this.perf.end('render');
        this.#masks?.endFrame();
        this.#paintHud();
        return true;
    }

    #paintHud() {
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
            this.perf.count('draw calls', this.#shellParts.executor().counts.drawCalls);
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

    #gpuGone() {
        const overlay = byId('overlay');
        overlay.textContent = 'The GPU was lost';
        overlay.hidden = false;
        this.end();
    }

    onLoaded() {
        ui.loaded(this);
        this.loop.start();
    }

    end() {
        this.#parts?.shell.loop.pause();
        this.#lifetime.abort();
        this.sound.pauseAll();
        document.exitPointerLock?.();
        ui.gameOver({ score: this.engine.score, wave: this.mode === GameMode.WAVES ? this.engine.wave : undefined });
    }

    dispose() {
        this.#lifetime.abort();
        this.sound.stopAll();
        this.chunkBitmaps.stop();
        const parts = this.#parts;
        if (parts !== null) {
            parts.shell.dispose();
            parts.stopPainter();
        }
    }

    async load() {
        await this.levelSetupTasks
            .add('Loading Resources', whenAssetsLoaded)
            .run();
        this.onLoaded();
    }
}

async function imageSizes() : Promise<ImageSizes> {
    const loading : Promise<HTMLImageElement>[] = [];
    for (let i = 0; i < GAME_IMAGES.length; i++) {
        loading.push(loadImage(GAME_IMAGES[i]));
    }
    const images = await Promise.all(loading);
    const sizes = {} as Record<GameImage, { width : number; height : number }>;
    for (let i = 0; i < GAME_IMAGES.length; i++) {
        sizes[GAME_IMAGES[i]] = { width: images[i].width, height: images[i].height };
    }
    return sizes;
}
