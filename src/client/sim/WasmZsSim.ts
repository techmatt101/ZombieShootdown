import { type ChunkEvent, type ChunkEventLog, CHUNK_EVENT_STRIDE } from 'apparatus/contract/world/chunkEvents';
import type { DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import { LightFrameRecord } from 'apparatus/lighting/contract/LightFrameRecord';
import { InPlace } from 'apparatus/runtime/WasmHost';
import { wasmUrl } from 'virtual:zs-sim-wasm';
import { instantiateWasm } from '../../core/wasmModule';
import { ZS_ACTIONS } from '../../contract/input/ZsAction';
import type { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import type { ZsMode } from '../../contract/game/ZsMode';
import type { ZsSim } from './ZsSim';
import type { ZsSimFrame } from './ZsSimFrame';

export interface ZsSimExports {
    readonly memory : WebAssembly.Memory;
    init(seed : number, mode : number, screenCentreX : number, screenCentreY : number) : void;
    setStick(x : number, y : number) : void;
    setAim(x : number, y : number, source : number) : void;
    setHeld(action : number, isDown : number) : void;
    step(dt : number) : void;
    zoomBy(amount : number) : void;
    buildFrame() : void;
    spriteNumbers() : number;
    spriteCount() : number;
    floorCells() : number;
    floorCount() : number;
    hudNumbers() : number;
    lightF32() : number;
    lightU32() : number;
    lightCount() : number;
    lightHasGlow() : number;
    fanFloats() : number;
    fanVersion() : number;
    shadowOffset() : number;
    shadowFloats() : number;
    memoryCount() : number;
    memorySize() : number;
    memoryMask(index : number) : number;
    lightViewLeft() : number;
    lightViewTop() : number;
    lightZoom() : number;
    lightFocusX() : number;
    lightFocusY() : number;
    eventNumbers() : number;
    eventCount() : number;
    clearEvents() : void;
    takeChunkEvents() : number;
    chunkEventNumbers() : number;
    buildDebug() : void;
    debugNumbers() : number;
    debugCount() : number;
    entityAt(x : number, y : number) : number;
    entityKind(id : number) : number;
    setNoClip(isOn : number) : void;
    movePlayerTo(x : number, y : number) : void;
    takeControl(id : number) : void;
}

function simImports() : WebAssembly.Imports {
    return {
        env: {
            abort() {
                throw new Error('The sim aborted');
            },
            'Math.cos': Math.cos,
            'Math.sin': Math.sin,
            'Math.tan': Math.tan,
            'Math.asin': Math.asin,
            'Math.atan2': Math.atan2,
            'Math.exp': Math.exp,
            'Math.pow': Math.pow,
            'Math.hypot': Math.hypot,
        },
    };
}

export async function loadSimExports(url : string = wasmUrl) : Promise<ZsSimExports> {
    const instance = await instantiateWasm(url, simImports());
    return instance.exports as unknown as ZsSimExports;
}

export class WasmZsSim implements ZsSim {
    readonly #wasm : ZsSimExports;
    readonly #memory : InPlace;
    readonly #light = new LightFrameRecord();

    constructor(wasm : ZsSimExports, seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) {
        this.#wasm = wasm;
        this.#memory = new InPlace(wasm.memory);
        wasm.init(seed, mode, screenCentreX, screenCentreY);
    }

    step(input : ZsInputFrame, dt : number) {
        const wasm = this.#wasm;
        wasm.setStick(input.stickX, input.stickY);
        wasm.setAim(input.aimX, input.aimY, input.aimSource);
        for (let action = 0; action < ZS_ACTIONS; action++) wasm.setHeld(action, input.isHeld(action) ? 1 : 0);
        wasm.step(dt);
    }

    buildFrame(frame : ZsSimFrame) {
        const wasm = this.#wasm, memory = this.#memory;
        wasm.buildFrame();
        frame.spriteNumbers = memory.f32(wasm.spriteNumbers());
        frame.spriteCount = wasm.spriteCount();
        frame.floorCells = memory.i32(wasm.floorCells());
        frame.floorCount = wasm.floorCount();
        frame.hud = memory.f64(wasm.hudNumbers());
        frame.light = this.#readLight();
    }

    #readLight() : LightFrameRecord {
        const wasm = this.#wasm, memory = this.#memory, light = this.#light;
        light.f32 = memory.f32(wasm.lightF32());
        light.u32 = memory.u32(wasm.lightU32());
        light.lightCount = wasm.lightCount();
        light.hasGlow = wasm.lightHasGlow() !== 0;
        light.fanFloats = wasm.fanFloats();
        light.fanVersion = wasm.fanVersion();
        light.shadowOffset = wasm.shadowOffset();
        light.shadowFloats = wasm.shadowFloats();
        const memoryCount = light.memoryCount = wasm.memoryCount();
        light.memorySize = wasm.memorySize();
        const masks = light.memoryMasks;
        masks.length = memoryCount;
        for (let i = 0; i < memoryCount; i++) masks[i] = memory.u8(wasm.memoryMask(i));
        light.viewLeft = wasm.lightViewLeft();
        light.viewTop = wasm.lightViewTop();
        light.zoom = wasm.lightZoom();
        light.focusX = wasm.lightFocusX();
        light.focusY = wasm.lightFocusY();
        return light;
    }

    zoomBy(amount : number) {
        this.#wasm.zoomBy(amount);
    }

    buildDebug(into : DebugShapeList) {
        const wasm = this.#wasm;
        wasm.buildDebug();
        into.numbers = this.#memory.f64(wasm.debugNumbers());
        into.count = wasm.debugCount();
    }

    entityAt(x : number, y : number) {
        return this.#wasm.entityAt(x, y);
    }

    entityKind(id : number) {
        return this.#wasm.entityKind(id);
    }

    setNoClip(isOn : boolean) {
        this.#wasm.setNoClip(isOn ? 1 : 0);
    }

    movePlayerTo(x : number, y : number) {
        this.#wasm.movePlayerTo(x, y);
    }

    takeControl(id : number) {
        this.#wasm.takeControl(id);
    }

    takeChunkEvents(into : ChunkEventLog) {
        const wasm = this.#wasm;
        let taken = wasm.takeChunkEvents();
        while (taken > 0) {
            const numbers = this.#memory.f64(wasm.chunkEventNumbers());
            for (let i = 0; i < taken * CHUNK_EVENT_STRIDE; i += CHUNK_EVENT_STRIDE) {
                into.record(numbers[i] as ChunkEvent, numbers[i + 1], numbers[i + 2]);
            }
            taken = wasm.takeChunkEvents();
        }
    }

    eventCount() {
        return this.#wasm.eventCount();
    }

    eventNumbers() {
        return this.#memory.f64(this.#wasm.eventNumbers());
    }

    clearEvents() {
        this.#wasm.clearEvents();
    }
}
