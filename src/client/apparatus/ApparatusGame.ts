import { GamepadController as ShellGamepadController } from 'apparatus/client/input/GamepadController';
import { InputHandler as ShellInputHandler } from 'apparatus/client/input/InputHandler';
import type { StickActions } from 'apparatus/client/input/InputTarget';
import { type KeyMappings, resolveKeyMappings } from 'apparatus/client/input/KeyMapper';
import { MouseAndKeyboardAdaptor as ShellMouseAndKeyboardAdaptor } from 'apparatus/client/input/MouseAndKeyboardAdaptor';
import { MouseAndKeyboardController as ShellMouseAndKeyboardController } from 'apparatus/client/input/MouseAndKeyboardController';
import { TouchController } from 'apparatus/client/input/TouchController';
import type { Painter } from 'apparatus/client/paint/Painter';
import type { ShellFloors } from 'apparatus/client/shell/GameShell';
import { type DebugLayers, drawDebugShapes } from 'apparatus/client/debug/DebugOverlay';
import type { HitchMeter } from 'apparatus/client/debug/HitchMeter';
import type { GpuExecutor } from 'apparatus/client/render/gpu/GpuExecutor';
import { DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import { ui } from '../../app';
import { Config } from '../../config';
import { ZsEvent, NUMBERS_PER_EVENT } from '../../contract/game/ZsEvents';
import { ZsMode } from '../../contract/game/ZsMode';
import { ZsHudAt, type ZsNearbyDoor } from '../../contract/frame/ZsHud';
import { ZsAction } from '../../contract/input/ZsAction';
import { Canvas } from '../../lib/Canvas';
import { byId } from '../../lib/dom';
import type { IVector } from '../../lib/geometry/IVector';
import { loadImage, whenAssetsLoaded } from '../../lib/assets';
import type { GameSound } from '../zsSound';
import { TaskCollection } from '../../lib/TaskCollection';
import { GAME_IMAGES, GameImage, type ImageSizes, describeGameSprites, gameImageUrls, imageUrl } from '../art/gameSprites';
import type { DebugCommands } from '../DebugTool';
import { PerfOverlay } from '../PerfOverlay';
import { MaskPictures } from '../render/MaskPictures';
import { SpritePictures } from '../render/SpritePictures';
import { PageAction, PressToggle, ZsPageInputFrame } from '../input/ZsPageInput';
import { openZsShell, type ZsShellPartsOf } from '../shell/zsShell';
import type { ZsSim } from '../sim/ZsSim';
import type { ZsSimFrame } from '../sim/ZsSimFrame';
import { SpriteCrops } from './SpriteCrops';
import { ZsFloorLooks, ZsFloorSource, type ZsFloorLook } from './ZsFloors';
import { ZsSimHost } from './ZsSimHost';
import { ZsSimPainter } from './ZsSimPainter';
import { isLightingOn } from '../settings';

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
    ZOOM_IN: PageAction.ZOOM_IN,
    ZOOM_OUT: PageAction.ZOOM_OUT,
    TOGGLE_DEBUG: PageAction.TOGGLE_DEBUG,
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

type SimShellParts = ZsShellPartsOf<ZsSimFrame, ZsSimHost, ZsPageInputFrame, ZsFloorLook>;

class SimCamera {
    #zoom = 1;
    #left = 0;
    #top = 0;
    #sim : ZsSim | null = null;

    use(sim : ZsSim) {
        this.#sim = sim;
    }

    refresh(hud : Float64Array<ArrayBufferLike>) {
        this.#zoom = hud[ZsHudAt.ZOOM];
        this.#left = hud[ZsHudAt.VIEW_LEFT];
        this.#top = hud[ZsHudAt.VIEW_TOP];
    }

    screenToWorld(screen : IVector, out : IVector) {
        out.x = this.#left + screen.x / this.#zoom;
        out.y = this.#top + screen.y / this.#zoom;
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

    get nearbyDoor() : ZsNearbyDoor {
        return this.hud[ZsHudAt.NEARBY_DOOR] as ZsNearbyDoor;
    }
}

export class ApparatusGame {
    readonly engine = new SimFacts();
    readonly mode : ZsMode;
    canvas : Canvas;
    readonly input = new ZsPageInputFrame();
    readonly sound : GameSound;
    camera = new SimCamera();
    pictures = new SpritePictures();
    debugView : PressToggle;
    levelSetupTasks : TaskCollection;
    readonly #seed : number;
    readonly #makeSim : (seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) => Promise<ZsSim>;
    #lifetime = new AbortController();
    #perfOverlay : PerfOverlay | null = null;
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

    constructor(makeSim : (seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) => Promise<ZsSim>, seed : number, mode : ZsMode, sound : GameSound) {
        this.#makeSim = makeSim;
        this.mode = mode;
        this.#seed = seed;
        this.canvas = new Canvas(byId<HTMLCanvasElement>('game'));
        this.sound = sound;
        this.debugView = new PressToggle(this.input, PageAction.TOGGLE_DEBUG, Config.debug);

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
                const parts = await openZsShell<ZsSimFrame, ZsSimHost, ZsPageInputFrame, ZsFloorLook>(this.canvas.element, this.pictures, {
                    inputRead: () => this.#inputRead(),
                    update: (dt) => this.#updateUi(dt),
                    painted: () => this.#painted(),
                }, await loadImage('vision'), gameImageUrls(), () => this.#gpuGone(), floors);
                if (parts === null) throw new Error('WebGPU is not supported');
                this.#parts = parts;
            })
            .add('Sound', () => {
                this.sound.start();
            })
            .add('World', async () => {
                const sizes = this.#sizes = await imageSizes();
                describeGameSprites(this.pictures, sizes);
                const sim = await this.#makeSim(this.#seed, mode, this.canvas.center.x, this.canvas.center.y);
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
        const input = new ShellInputHandler(this.input, shell.signal);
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
        input.loadController(new TouchController(this.canvas.element, shell.signal));
        input.load();
        keyboard.loadKeyBindings(resolveKeyMappings(zsMappings(Config.keyMappings), ZS_ACTION_NAMES));
        gamepad.loadKeyBindings(resolveKeyMappings(zsMappings(Config.gamepadKeyMappings), ZS_ACTION_NAMES));
        const executor = parts.executor();
        const masks = this.#masks = new MaskPictures(shown.light.memorySize, executor);
        const painter = this.#painter = new ZsSimPainter(parts.lighting, this.pictures, new SpriteCrops(this.#sizes!), masks);
        painter.isLit = isLightingOn();
        shell.floors?.listen(painter);
        shell.renderer.addWorldDrawing(WORLD_LAYER, painter);
        this.#countForTheReadout(shell.hitches, executor);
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
    }

    #painted() {
        this.#masks?.endFrame();
        ui.present(this.debugView.isOn);
        return true;
    }

    #paintPerf(ctx : CanvasRenderingContext2D, width : number) {
        this.#perfOverlay?.paint(ctx, width);
    }

    #countForTheReadout(hitches : HitchMeter, executor : GpuExecutor) {
        const floors = this.#shellParts.shell.floors;
        hitches.addCounter('entities', () => this.engine.hud[ZsHudAt.ENTITY_COUNT]);
        hitches.addCounter('chunks', () => this.engine.hud[ZsHudAt.CHUNK_COUNT]);
        hitches.addCounter('chunks pending', () => floors === null ? 0 : floors.waiting);
        hitches.addCounter('collision pairs', () => this.engine.hud[ZsHudAt.COLLISION_PAIRS]);
        hitches.addCounter('draw calls', () => executor.counts.drawCalls);
        hitches.addCounter('light points', () => this.engine.hud[ZsHudAt.LIGHT_POINTS]);
        this.#perfOverlay = new PerfOverlay(hitches);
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
        this.sound.suspend();
        document.exitPointerLock?.();
        ui.gameOver({ score: this.engine.score, wave: this.mode === ZsMode.WAVES ? this.engine.wave : undefined });
    }

    dispose() {
        this.#lifetime.abort();
        this.sound.suspend();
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
