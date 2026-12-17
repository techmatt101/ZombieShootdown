import { wasmUrl } from 'virtual:zs-engine-wasm';
import { instantiateWasm } from '../core/wasmModule';
import { emptyFrame, type FrameData } from './FrameData';

export enum GameMode {
    WAVES,
    AMBIENT,
    BUNNIES,
}

export enum EngineEvent {
    CHUNK_LOADED = 1,
    CHUNK_UNLOADED = 2,
    GAME_OVER = 3,
    WAVE_STARTED = 4,
}

export enum EngineInput {
    MOVE_X,
    MOVE_Y,
    AIM_X,
    AIM_Y,
    FIRE,
    INTERACT,
}

export enum NearbyDoor {
    NONE = -1,
    CLOSED = 0,
    OPEN = 1,
}

export const INTS_PER_EVENT = 4;
export const FLOATS_PER_DEBUG_SHAPE = 8;
const INPUT_FIELDS = 8;
const BYTES_PER_F64 = 8;
const F32_SHIFT = 2;

interface EngineExports {
    memory : WebAssembly.Memory;
    init(seed : number, mode : number, screenCentreX : number, screenCentreY : number) : void;
    step(dt : number) : void;
    inputPointer() : number;
    registerTexture(id : number, width : number, height : number, hasNormals : number) : void;
    setScreenCentre(x : number, y : number) : void;
    zoomBy(amount : number) : void;
    addBunnies(count : number) : void;
    score() : number;
    wave() : number;
    isGameOver() : number;
    playerHealth() : number;
    nearbyDoorState() : number;
    pointerWorldX() : number;
    pointerWorldY() : number;
    pointerShown() : number;
    cameraX() : number;
    cameraY() : number;
    cameraZoom() : number;
    viewLeft() : number;
    viewTop() : number;
    halfViewWidth() : number;
    halfViewHeight() : number;
    focusWorldX() : number;
    focusWorldY() : number;
    eventsPointer() : number;
    eventCount() : number;
    clearEvents() : void;
    entityCount() : number;
    chunkCount() : number;
    collisionPairs() : number;
    setNoClip(isOn : number) : void;
    entityAt(x : number, y : number) : number;
    entityKind(id : number) : number;
    takeControl(id : number) : void;
    movePlayerTo(x : number, y : number) : void;
    buildFrame() : void;
    spritesPointer() : number;
    spriteCount() : number;
    runsPointer() : number;
    runCount() : number;
    lightsPointer() : number;
    lightCount() : number;
    hasGlow() : number;
    fansPointer() : number;
    fanFloats() : number;
    fanVersion() : number;
    fanFirstPointer() : number;
    fanCountPointer() : number;
    shadowsPointer() : number;
    shadowFloats() : number;
    shadowFirstPointer() : number;
    shadowCountPointer() : number;
    memoryCount() : number;
    memoryQuadsPointer() : number;
    memoryIdsPointer() : number;
    memoryVersionsPointer() : number;
    memoryMasksPointer() : number;
    memorySize() : number;
    chunkBitmapReady(slot : number, cx : number, cy : number) : number;
    buildDebug() : void;
    debugPointer() : number;
    debugCount() : number;
    lightPoints() : number;
}

const imports = {
    env: {
        abort() {
            throw new Error('engine aborted');
        },
        seed: () => Date.now(),
        trace() {
        },
    },
};

export async function loadEngine() : Promise<Engine> {
    const instance = await instantiateWasm(wasmUrl, imports);
    return new Engine(instance.exports as unknown as EngineExports);
}

export class Engine {
    readonly exports : EngineExports;
    #buffer : ArrayBuffer | null = null;
    #f64 = new Float64Array(0);
    #frame : FrameData = emptyFrame();

    constructor(exports : EngineExports) {
        this.exports = exports;
    }

    get f64() {
        this.#refreshViews();
        return this.#f64;
    }

    get f32() {
        this.#refreshViews();
        return this.#frame.f32;
    }

    get i32() {
        this.#refreshViews();
        return this.#frame.i32;
    }

    get u8() {
        this.#refreshViews();
        return this.#frame.u8;
    }

    start(seed : number, mode : GameMode, screenCentreX : number, screenCentreY : number) {
        this.exports.init(seed, mode, screenCentreX, screenCentreY);
    }

    registerTexture(id : number, width : number, height : number, hasNormals : boolean) {
        this.exports.registerTexture(id, width, height, hasNormals ? 1 : 0);
    }

    setInput(field : EngineInput, value : number) {
        this.f64[this.exports.inputPointer() / BYTES_PER_F64 + field] = value;
    }

    clearInput() {
        const first = this.exports.inputPointer() / BYTES_PER_F64;
        this.f64.fill(0, first, first + INPUT_FIELDS);
    }

    step(dt : number) {
        this.exports.step(dt);
    }

    get eventCount() {
        return this.exports.eventCount();
    }

    eventField(event : number, field : number) {
        return this.i32[(this.exports.eventsPointer() >> F32_SHIFT) + event * INTS_PER_EVENT + field];
    }

    clearEvents() {
        this.exports.clearEvents();
    }

    get isGameOver() {
        return this.exports.isGameOver() !== 0;
    }

    get score() {
        return this.exports.score();
    }

    get wave() {
        return this.exports.wave();
    }

    get playerHealth() {
        return this.exports.playerHealth();
    }

    get nearbyDoor() : NearbyDoor {
        return this.exports.nearbyDoorState();
    }

    readFrame() : FrameData {
        const exports = this.exports;
        exports.buildFrame();
        this.#refreshViews();
        const frame = this.#frame;
        frame.spriteOffset = exports.spritesPointer() >> F32_SHIFT;
        frame.spriteCount = exports.spriteCount();
        frame.runOffset = exports.runsPointer() >> F32_SHIFT;
        frame.runCount = exports.runCount();
        frame.lightOffset = exports.lightsPointer() >> F32_SHIFT;
        frame.lightCount = exports.lightCount();
        frame.hasGlow = exports.hasGlow() !== 0;
        frame.fanOffset = exports.fansPointer() >> F32_SHIFT;
        frame.fanFloats = exports.fanFloats();
        frame.fanVersion = exports.fanVersion();
        frame.fanFirstOffset = exports.fanFirstPointer() >> F32_SHIFT;
        frame.fanCountOffset = exports.fanCountPointer() >> F32_SHIFT;
        frame.shadowOffset = exports.shadowsPointer() >> F32_SHIFT;
        frame.shadowFloats = exports.shadowFloats();
        frame.shadowFirstOffset = exports.shadowFirstPointer() >> F32_SHIFT;
        frame.shadowCountOffset = exports.shadowCountPointer() >> F32_SHIFT;
        frame.memoryCount = exports.memoryCount();
        frame.memoryQuadOffset = exports.memoryQuadsPointer() >> F32_SHIFT;
        frame.memoryIdOffset = exports.memoryIdsPointer() >> F32_SHIFT;
        frame.memoryVersionOffset = exports.memoryVersionsPointer() >> F32_SHIFT;
        frame.memoryMaskOffset = exports.memoryMasksPointer() >> F32_SHIFT;
        frame.viewLeft = exports.viewLeft();
        frame.viewTop = exports.viewTop();
        frame.zoom = exports.cameraZoom();
        frame.focusX = exports.focusWorldX();
        frame.focusY = exports.focusWorldY();
        return frame;
    }

    readDebugShapes() {
        this.exports.buildDebug();
        return { first: this.exports.debugPointer() >> F32_SHIFT, count: this.exports.debugCount(), shapes: this.f32 };
    }

    #refreshViews() {
        const buffer = this.exports.memory.buffer;
        if (buffer === this.#buffer) return;
        this.#buffer = buffer;
        this.#f64 = new Float64Array(buffer);
        const frame = this.#frame;
        frame.f32 = new Float32Array(buffer);
        frame.i32 = new Int32Array(buffer);
        frame.u32 = new Uint32Array(buffer);
        frame.u8 = new Uint8Array(buffer);
    }
}
