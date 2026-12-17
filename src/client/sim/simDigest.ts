import { DEBUG_SHAPE_STRIDE, type DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import type { ChunkEventLog } from 'apparatus/contract/world/chunkEvents';
import { FLOATS_PER_ZS_SPRITE } from '../../contract/frame/zsFrameLayout';
import { NUMBERS_PER_FLOOR } from '../../contract/frame/ZsFloorList';
import { ZsHudAt } from '../../contract/frame/ZsHud';
import { NUMBERS_PER_EVENT } from '../../contract/game/ZsEvents';
import { AimSource } from 'apparatus/contract/input/AimSource';
import { ZsAction } from '../../contract/input/ZsAction';
import type { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import { LIGHT_FLOATS, MEMORY_FLOATS } from 'apparatus/lighting/contract/lightLayout';
import type { ZsSim } from './ZsSim';
import type { ZsSimFrame } from './ZsSimFrame';

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const SCRIPT_PHASE_STEPS = 90;
const FIRE_EVERY = 7;
const FIRE_FOR = 3;
const INTERACT_EVERY = 50;
const INTERACT_FOR = 2;
const AIM_DISTANCE = 200;
const AIM_TURN_PER_STEP = 0.05;
const STICKS = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0, 0]];

export class Digest {
    #hash = FNV_OFFSET;
    readonly #bytes = new Uint8Array(8);
    readonly #view = new DataView(this.#bytes.buffer);

    number(value : number) {
        this.#view.setFloat64(0, value, true);
        const bytes = this.#bytes;
        let hash = this.#hash;
        for (let i = 0; i < 8; i++) hash = Math.imul(hash ^ bytes[i], FNV_PRIME);
        this.#hash = hash;
    }

    numbers(values : ArrayLike<number>, from : number, to : number) {
        for (let i = from; i < to; i++) this.number(values[i]);
    }

    get value() : string {
        return (this.#hash >>> 0).toString(16).padStart(8, '0');
    }
}

export interface FrameDigests {
    sprites : string;
    floors : string;
    hud : string;
    lights : string;
    fans : string;
    shadows : string;
    memory : string;
}

export function frameDigests(frame : ZsSimFrame, withFanVersion = true) : FrameDigests {
    const sprites = new Digest();
    sprites.number(frame.spriteCount);
    sprites.numbers(frame.spriteNumbers, 0, frame.spriteCount * FLOATS_PER_ZS_SPRITE);
    const floors = new Digest();
    floors.number(frame.floorCount);
    floors.numbers(frame.floorCells, 0, frame.floorCount * NUMBERS_PER_FLOOR);
    const hud = new Digest();
    hud.numbers(frame.hud, 0, ZsHudAt.COUNT);
    const light = frame.light;
    const lights = new Digest();
    lights.number(light.lightCount);
    lights.number(light.hasGlow ? 1 : 0);
    lights.numbers(light.f32, light.lightOffset, light.lightOffset + light.lightCount * LIGHT_FLOATS);
    lights.numbers([light.viewLeft, light.viewTop, light.zoom, light.focusX, light.focusY], 0, 5);
    const fans = new Digest();
    fans.number(light.fanFloats);
    if (withFanVersion) fans.number(light.fanVersion);
    fans.numbers(light.f32, light.fanOffset, light.fanOffset + light.fanFloats);
    fans.numbers(light.u32, light.fanFirstOffset, light.fanFirstOffset + light.lightCount);
    fans.numbers(light.u32, light.fanCountOffset, light.fanCountOffset + light.lightCount);
    const shadows = new Digest();
    shadows.number(light.shadowFloats);
    shadows.numbers(light.f32, light.shadowOffset, light.shadowOffset + light.shadowFloats);
    shadows.numbers(light.u32, light.shadowFirstOffset, light.shadowFirstOffset + light.lightCount);
    shadows.numbers(light.u32, light.shadowCountOffset, light.shadowCountOffset + light.lightCount);
    const memory = new Digest();
    memory.number(light.memoryCount);
    memory.numbers(light.f32, light.memoryOriginOffset, light.memoryOriginOffset + light.memoryCount * MEMORY_FLOATS);
    memory.numbers(light.u32, light.memoryIdOffset, light.memoryIdOffset + light.memoryCount);
    memory.numbers(light.u32, light.memoryVersionOffset, light.memoryVersionOffset + light.memoryCount);
    for (let i = 0; i < light.memoryCount; i++) memory.numbers(light.memoryMasks[i], 0, light.memoryMasks[i].length);
    return { sprites: sprites.value, floors: floors.value, hud: hud.value, lights: lights.value, fans: fans.value, shadows: shadows.value, memory: memory.value };
}

export function debugDigest(shapes : DebugShapeList) : string {
    const digest = new Digest();
    digest.number(shapes.count);
    digest.numbers(shapes.numbers, 0, shapes.count * DEBUG_SHAPE_STRIDE);
    return digest.value;
}

export function eventsDigest(sim : ZsSim, chunkEvents : ChunkEventLog) : string {
    const digest = new Digest();
    const count = sim.eventCount();
    digest.number(count);
    digest.numbers(sim.eventNumbers(), 0, count * NUMBERS_PER_EVENT);
    sim.clearEvents();
    chunkEvents.clear();
    sim.takeChunkEvents(chunkEvents);
    digest.numbers(chunkEvents.entries, 0, chunkEvents.entries.length);
    return digest.value;
}

export function scriptedInput(input : ZsInputFrame, step : number) {
    const stick = STICKS[Math.floor(step / SCRIPT_PHASE_STEPS) % STICKS.length];
    input.stickX = stick[0];
    input.stickY = stick[1];
    const angle = step * AIM_TURN_PER_STEP;
    input.aimX = Math.cos(angle) * AIM_DISTANCE;
    input.aimY = Math.sin(angle) * AIM_DISTANCE;
    input.aimSource = AimSource.MOUSE;
    input.hold(ZsAction.FIRE, step % FIRE_EVERY < FIRE_FOR);
    input.hold(ZsAction.INTERACT, step % INTERACT_EVERY < INTERACT_FOR);
}
