import { GamepadController as ShellGamepadController } from 'apparatus/client/input/GamepadController';
import { InputHandler as ShellInputHandler } from 'apparatus/client/input/InputHandler';
import type { StickActions } from 'apparatus/client/input/InputTarget';
import { type KeyMappings, resolveKeyMappings } from 'apparatus/client/input/KeyMapper';
import { MouseAndKeyboardAdaptor as ShellMouseAndKeyboardAdaptor } from 'apparatus/client/input/MouseAndKeyboardAdaptor';
import { MouseAndKeyboardController as ShellMouseAndKeyboardController } from 'apparatus/client/input/MouseAndKeyboardController';
import type { Painter } from 'apparatus/client/paint/Painter';
import type { ShellFloors } from 'apparatus/client/shell/GameShell';
import { type DebugLayers, drawDebugShapes } from 'apparatus/client/debug/DebugOverlay';
import { DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import { ui } from '../../app';
import { Config } from '../../config';
import { ZsEvent, NUMBERS_PER_EVENT } from '../../contract/game/ZsEvents';
import type { ZsMode } from '../../contract/game/ZsMode';
import { ZsHudAt, type ZsNearbyDoor } from '../../contract/frame/ZsHud';
import { ZsAction } from '../../contract/input/ZsAction';
import { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import { GameMode, type NearbyDoor } from '../../engine/Engine';
import type { ViewBounds, ViewCamera } from '../../engine/EngineCamera';
import { Canvas, HudCanvas } from '../../lib/Canvas';
import { ActionToggle } from '../../lib/controllers/ActionToggle';
import { InputAction } from '../../lib/controllers/InputAction';
import { InputHandler } from '../../lib/controllers/InputHandler';
import type { InputState } from '../../lib/controllers/InputState';
import { MouseAndKeyboardAdaptor } from '../../lib/controllers/MouseAndKeyboardAdaptor';
import { MouseAndKeyboardController } from '../../lib/controllers/MouseAndKeyboardController';
import { Sound, SoundController } from '../../lib/controllers/SoundController';
import { byId } from '../../lib/dom';
import type { IVector } from '../../lib/geometry/IVector';
import { PerfStats } from '../../lib/PerfStats';
import { loadImage, loadSound, whenAssetsLoaded } from '../../lib/assets';
import { TaskCollection } from '../../lib/TaskCollection';
import { GAME_IMAGES, GameImage, type ImageSizes, describeGameSprites, gameImageUrls, imageUrl } from '../art/gameSprites';
import { Crosshair } from '../Crosshair';
import type { DebugCommands } from '../DebugTool';
import { PerfOverlay } from '../PerfOverlay';
import { MaskPictures } from '../render/MaskPictures';
import { SpritePictures } from '../render/SpritePictures';
import { ZsControls } from '../shell/ZsInput';
import { openZsShell, type ZsShellPartsOf } from '../shell/zsShell';
import type { ZsSim } from '../sim/ZsSim';
import type { ZsSimFrame } from '../sim/ZsSimFrame';
import { SpriteCrops } from './SpriteCrops';
import { ZsFloorLooks, ZsFloorSource, type ZsFloorLook } from './ZsFloors';
import { ZsSimHost } from './ZsSimHost';
import { ZsSimPainter } from './ZsSimPainter';

const WORLD_LAYER = 0;
const NOTHING_SELECTED = -1;
const NO_KIND = 0;
const EVENT_A = 1;
const EVENT_B = 2;

const ZS_ACTION_NAMES = {
    ACTION_1: ZsAction.FIRE,
    INTERACT: ZsAction.INTERACT,
    UP: ZsAction.UP,
    DOWN: ZsAction.DOWN,
    LEFT: ZsAction.LEFT,
    RIGHT: ZsAction.RIGHT,
} as const;

type ZsActionName = keyof typeof ZS_ACTION_NAMES;

const KEYBOARD_STICK : StickActions = { up: ZsAction.UP, down: ZsAction.DOWN, left: ZsAction.LEFT, right: ZsAction.RIGHT };

function isZsActionName(name : string) : name is ZsActionName {
    return Object.hasOwn(ZS_ACTION_NAMES, name);
}

function zsMappings(mappings : KeyMappings<string>) : KeyMappings<ZsActionName> {
    const kept : KeyMappings<ZsActionName> = {};
    const codes = Object.keys(mappings);
    for (let i = 0; i < codes.length; i++) {
        const name = mappings[codes[i]];
        if (name !== undefined && isZsActionName(name)) kept[codes[i]] = name;
    }
    return kept;
}

type SimShellParts = ZsShellPartsOf<ZsSimFrame, ZsSimHost, ZsInputFrame, ZsFloorLook>;

class SimCamera implements ViewCamera {
    zoom = 1;
    readonly view : ViewBounds = { left: 0, top: 0, right: 0, bottom: 0 };
    readonly target = { x: 0, y: 0 };
    readonly halfView = { x: 0, y: 0 };
    #sim : ZsSim | null = null;

    use(sim : ZsSim) {
        this.#sim = sim;
    }

    refresh(hud : Float64Array<ArrayBufferLike>) {
        this.zoom = hud[ZsHudAt.ZOOM];
        this.halfView.x = hud[ZsHudAt.HALF_VIEW_WIDTH];
        this.halfView.y = hud[ZsHudAt.HALF_VIEW_HEIGHT];
        this.view.left = hud[ZsHudAt.VIEW_LEFT];
        this.view.top = hud[ZsHudAt.VIEW_TOP];
        this.view.right = this.view.left + this.halfView.x * 2;
        this.view.bottom = this.view.top + this.halfView.y * 2;
        this.target.x = hud[ZsHudAt.HAS_TARGET] !== 0 ? hud[ZsHudAt.TARGET_X] : hud[ZsHudAt.CAMERA_X];
        this.target.y = hud[ZsHudAt.HAS_TARGET] !== 0 ? hud[ZsHudAt.TARGET_Y] : hud[ZsHudAt.CAMERA_Y];
    }

    screenToWorld(screen : IVector, out : IVector) {
        out.x = this.view.left + screen.x / this.zoom;
        out.y = this.view.top + screen.y / this.zoom;
        return out;
    }

    worldToScreen(world : IVector, out : IVector) {
        out.x = (world.x - Math.trunc(this.view.left)) * this.zoom;
        out.y = (world.y - Math.trunc(this.view.top)) * this.zoom;
        return out;
    }

    zoomBy(amount : number) {
        this.#sim?.zoomBy(amount);
    }
}

class SimFacts {
    hud : Float64Array<ArrayBufferLike> = new Float64Array(ZsHudAt.COUNT);
    frame : ZsSimFrame | null = null;
    sim : ZsSim | null = null;
    readonly exports = {
        entityAt: (x : number, y : number) => this.sim?.entityAt(x, y) ?? NOTHING_SELECTED,
        entityKind: (id : number) => this.sim?.entityKind(id) ?? NO_KIND,
        cameraX: () => this.hud[ZsHudAt.CAMERA_X],
        cameraY: () => this.hud[ZsHudAt.CAMERA_Y],
        cameraZoom: () => this.hud[ZsHudAt.ZOOM],
        viewLeft: () => this.hud[ZsHudAt.VIEW_LEFT],
        viewTop: () => this.hud[ZsHudAt.VIEW_TOP],
        halfViewWidth: () => this.hud[ZsHudAt.HALF_VIEW_WIDTH],
        halfViewHeight: () => this.hud[ZsHudAt.HALF_VIEW_HEIGHT],
        focusWorldX: () => this.hud[ZsHudAt.FOCUS_X],
        focusWorldY: () => this.hud[ZsHudAt.FOCUS_Y],
        playerHealth: () => this.hud[ZsHudAt.HEALTH],
        score: () => this.hud[ZsHudAt.SCORE],
        wave: () => this.hud[ZsHudAt.WAVE],
        nearbyDoorState: () => this.hud[ZsHudAt.NEARBY_DOOR],
        entityCount: () => this.hud[ZsHudAt.ENTITY_COUNT],
        chunkCount: () => this.hud[ZsHudAt.CHUNK_COUNT],
        lightCount: () => this.frame?.light.lightCount ?? 0,
        spriteCount: () => this.frame?.spriteCount ?? 0,
        memoryCount: () => this.frame?.light.memoryCount ?? 0,
    };

    get score() {
        return Math.trunc(this.hud[ZsHudAt.SCORE]);
    }

    get wave() {
        return Math.trunc(this.hud[ZsHudAt.WAVE]);
    }

    get playerHealth() {
        return Math.trunc(this.hud[ZsHudAt.HEALTH]);
    }

    get nearbyDoor() : NearbyDoor {
        return this.hud[ZsHudAt.NEARBY_DOOR] as ZsNearbyDoor as number as NearbyDoor;
    }
}

export class ApparatusGame {
    readonly engine = new SimFacts();
    readonly mode : GameMode;
    canvas : Canvas;
    hud : HudCanvas;
    input : InputHandler;
    inputState : InputState;
    sound : SoundController;
    camera = new SimCamera();
    pictures = new SpritePictures();
    debugView : ActionToggle;
    levelSetupTasks : TaskCollection;
    perf = new PerfStats();
    readonly #seed : number;
    readonly #makeSim : (seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) => Promise<ZsSim>;
    #lifetime = new AbortController();
    #perfOverlay = new PerfOverlay(this.perf);
    #crosshair : Crosshair;
    #pointer = { x: 0, y: 0 };
    #parts : SimShellParts | null = null;
    #host : ZsSimHost | null = null;
    #painter : ZsSimPainter | null = null;
    #masks : MaskPictures | null = null;
    #sizes : ImageSizes | null = null;
    #isDebugShown = false;
    readonly #debugShapes = new DebugShapeList();
    readonly #debugLayers : DebugLayers<ZsSimFrame> = {
        drawWorld: (ctx) => {
            const sim = this.engine.sim;
            if (sim === null) return;
            sim.buildDebug(this.#debugShapes);
            drawDebugShapes(ctx, this.#debugShapes);
        },
        drawScreen: (ctx, width) => this.#paintPerf(ctx, width),
    };
    readonly debugCommands : DebugCommands = {
        setNoClip: (isOn) => this.engine.sim?.setNoClip(isOn),
        entityAt: (x, y) => this.engine.sim?.entityAt(x, y) ?? NOTHING_SELECTED,
        takeControl: (entity) => this.engine.sim?.takeControl(entity),
        movePlayerTo: (x, y) => this.engine.sim?.movePlayerTo(x, y),
    };

    constructor(makeSim : (seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) => Promise<ZsSim>, seed : number, mode : GameMode) {
        this.#makeSim = makeSim;
        this.mode = mode;
        this.#seed = seed;
        this.canvas = new Canvas(byId<HTMLCanvasElement>('game'));
        this.hud = new HudCanvas(byId<HTMLCanvasElement>('hud'));
        this.#crosshair = new Crosshair(this.camera);
        this.sound = new SoundController(Config.sound);
        this.input = new InputHandler(this.signal);
        this.inputState = this.input.getState();
        const mouseAndKeyboardController = new MouseAndKeyboardController(this.canvas.element, this.signal);
        this.input.loadController(new MouseAndKeyboardAdaptor(mouseAndKeyboardController, this.camera));
        this.debugView = new ActionToggle(this.inputState, InputAction.TOGGLE_DEBUG, Config.debug);

        this.levelSetupTasks = new TaskCollection('Level Setup')
            .add('Renderer', async () => {
                const tilesUrl = imageUrl(GameImage.TILES), tileNormalsUrl = imageUrl(GameImage.TILE_NORMALS);
                const floors = (painter : () => Painter) : ShellFloors<ZsSimHost, ZsFloorLook> => ({
                    source: new ZsFloorSource(painter, tilesUrl, tileNormalsUrl),
                    looks: () => new ZsFloorLooks(seed),
                    isStreamed: () => true,
                    onGone: (error) => this.#floorsGone(error),
                    curtainUnder: null,
                });
                const parts = await openZsShell<ZsSimFrame, ZsSimHost, ZsInputFrame, ZsFloorLook>(this.canvas.element, this.pictures, {
                    inputRead: () => this.#inputRead(),
                    update: (dt) => this.#updateUi(dt),
                    beforePaint: () => this.perf.begin('render'),
                    painted: () => this.#painted(),
                }, await loadImage('vision'), gameImageUrls(), () => this.#gpuGone(), floors);
                if (parts === null) throw new Error('WebGPU is not supported');
                this.#parts = parts;
            })
            .add('Controllers', () => {
                mouseAndKeyboardController.loadKeyMappings(Config.keyMappings);
                void loadSound('horror-ambient').then((audio) => {
                    audio.loop = true;
                    this.sound.load(Sound.AMBIENT, audio);
                    this.sound.play(Sound.AMBIENT);
                });
            })
            .add('World', async () => {
                const sizes = this.#sizes = await imageSizes();
                describeGameSprites(this.pictures, null, sizes);
                const sim = await this.#makeSim(this.#seed, mode as number as ZsMode, this.canvas.center.x, this.canvas.center.y);
                this.camera.use(sim);
                this.#attach(sim);
                await Promise.all([this.#floorsIn(), this.#shellParts.shell.picturesIn]);
            });
    }

    get signal() {
        return this.#lifetime.signal;
    }

    get loop() {
        return this.#shellParts.shell.loop;
    }

    get isLit() {
        return this.#painter?.isLit ?? true;
    }

    set isLit(isLit : boolean) {
        if (this.#painter !== null) this.#painter.isLit = isLit;
    }

    get isDrawnWhole() {
        const parts = this.#parts;
        const floors = parts?.shell.floors ?? null;
        return parts !== null && this.#painter !== null && parts.executor().counts.skipped === 0 && parts.painter().waiting === 0
            && (floors === null || floors.waiting === 0);
    }

    get hitches() {
        return this.#parts?.shell.hitches ?? null;
    }

    get chunkBitmaps() {
        const floors = this.#parts?.shell.floors ?? null;
        return { pendingCount: floors === null ? 0 : floors.waiting };
    }

    get #shellParts() : SimShellParts {
        const parts = this.#parts;
        if (parts === null) throw new Error('The renderer is set up in the level setup');
        return parts;
    }

    #attach(sim : ZsSim) {
        const parts = this.#shellParts;
        const shell = parts.shell;
        const frame = new ZsInputFrame();
        const input = new ShellInputHandler(frame, shell.signal);
        const host = this.#host = new ZsSimHost(sim, this.pictures.describedIds(), () => this.#stepped());
        shell.attach(host, input);
        const shown = host.lastFrame;
        this.engine.frame = shown;
        this.engine.sim = sim;
        this.#readFacts(shown.hud);
        const keyboard = new ShellMouseAndKeyboardController(this.canvas.element, shell.signal);
        const gamepad = new ShellGamepadController(shown.inputPose);
        input.loadController(new ShellMouseAndKeyboardAdaptor(keyboard, shown.inputPose, KEYBOARD_STICK));
        input.loadController(gamepad);
        input.loadController(new ZsControls(this.input));
        input.load();
        keyboard.loadKeyBindings(resolveKeyMappings(zsMappings(Config.keyMappings), ZS_ACTION_NAMES));
        gamepad.loadKeyBindings(resolveKeyMappings(zsMappings(Config.gamepadKeyMappings), ZS_ACTION_NAMES));
        const executor = parts.executor();
        const masks = this.#masks = new MaskPictures(shown.light.memorySize, executor);
        const painter = this.#painter = new ZsSimPainter(parts.lighting, this.pictures, new SpriteCrops(this.#sizes!), masks);
        shell.floors?.listen(painter);
        shell.renderer.addWorldDrawing(WORLD_LAYER, painter);
        this.#showDebug(this.debugView.isOn);
    }

    #showDebug(isOn : boolean) {
        if (isOn === this.#isDebugShown) return;
        this.#isDebugShown = isOn;
        this.#parts?.shell.showDebug(isOn ? this.#debugLayers : null);
    }

    #floorsIn() : Promise<void> {
        return new Promise((resolve) => {
            const floors = this.#shellParts.shell.floors;
            if (floors === null || floors.waiting === 0) {
                resolve();
                return;
            }
            let isIn = false;
            const check = () => {
                if (isIn || floors.waiting !== 0) return;
                isIn = true;
                resolve();
            };
            floors.listen({ pictured: check, forgotten: check });
        });
    }

    #readFacts(hud : Float64Array<ArrayBufferLike>) {
        this.engine.hud = hud;
        this.camera.refresh(hud);
    }

    #inputRead() {
        this.perf.frame();
        this.perf.begin('update');
        this.debugView.update();
        this.#showDebug(this.debugView.isOn);
    }

    #stepped() {
        this.#handleEvents();
    }

    #updateUi(dt : number) {
        const host = this.#host;
        if (host !== null) this.#readFacts(host.lastFrame.hud);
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
        if (isDebugViewOn) ui.drawDebug(ctx);
        ui.paint(ctx);
        this.#paintCrosshair(ctx);
    }

    #paintPerf(ctx : CanvasRenderingContext2D, width : number) {
        const hud = this.engine.hud;
        this.perf.count('entities', hud[ZsHudAt.ENTITY_COUNT]);
        this.perf.count('chunks', hud[ZsHudAt.CHUNK_COUNT]);
        this.perf.count('chunks pending', this.#shellParts.shell.floors?.waiting ?? 0);
        this.perf.count('collision pairs', hud[ZsHudAt.COLLISION_PAIRS]);
        this.perf.count('draw calls', this.#shellParts.executor().counts.drawCalls);
        this.perf.count('light points', hud[ZsHudAt.LIGHT_POINTS]);
        this.#perfOverlay.paint(ctx, width);
    }

    #paintCrosshair(ctx : CanvasRenderingContext2D) {
        const hud = this.engine.hud;
        if (hud[ZsHudAt.POINTER_SHOWN] === 0) return;
        this.#pointer.x = hud[ZsHudAt.POINTER_X];
        this.#pointer.y = hud[ZsHudAt.POINTER_Y];
        this.#crosshair.paint(ctx, this.#pointer);
    }

    #handleEvents() {
        const sim = this.#host?.sim;
        if (sim === undefined) return;
        const count = sim.eventCount();
        const numbers = sim.eventNumbers();
        let isOver = false;
        for (let i = 0; i < count; i++) {
            const at = i * NUMBERS_PER_EVENT;
            const type = numbers[at];
            if (type === ZsEvent.WAVE_STARTED) {
                console.log(`WAVE ${numbers[at + EVENT_A]} HAS BEGUN! SPAWNED ${numbers[at + EVENT_B]} ZOMBIES`);
            } else if (type === ZsEvent.GAME_OVER) {
                isOver = true;
            }
        }
        sim.clearEvents();
        if (isOver) this.end();
    }

    #floorsGone(error : string) {
        console.error(`The floors can't be painted: ${error}`);
        this.#gpuGone();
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
