import { CHUNK_SIZE, chunkOf } from '../world/constants';
import { MAX_CHUNKS, NO_CHUNK, loadedChunkCount, loadedSlots, slotAt, slotCx, slotCy } from '../world/chunks';
import { fillPolygon } from './fillPolygon';

const WORLD_PIXELS_PER_MEMORY_PIXEL: f64 = 7;
export const MEMORY_SIZE: i32 = <i32>(CHUNK_SIZE / WORLD_PIXELS_PER_MEMORY_PIXEL);
const HALF_CHUNK: f64 = CHUNK_SIZE / 2;

export class RememberedChunk {
    mask: StaticArray<u8> = new StaticArray<u8>(MEMORY_SIZE * MEMORY_SIZE);
    version: i32 = 0;
    constructor(public id: i32) {}
}

const live = new StaticArray<RememberedChunk | null>(MAX_CHUNKS);
const stored = new Map<u64, RememberedChunk>();
let nextId: i32 = 1;

export const inViewSlots = new StaticArray<i32>(MAX_CHUNKS);
let inView: i32 = 0;

export function chunkKey(cx: i32, cy: i32): u64 {
    return (<u64><u32>cx << 32) | <u64><u32>cy;
}

export function clearMapMemory(): void {
    for (let i = 0; i < MAX_CHUNKS; i++) {
        unchecked(live[i] = null);
    }
    stored.clear();
    inView = 0;
}

export function rememberedChunkCount(): i32 {
    let count = stored.size;
    for (let i = 0; i < MAX_CHUNKS; i++) {
        if (unchecked(live[i]) !== null) count++;
    }
    return count;
}

export function memoryOf(slot: i32): RememberedChunk | null {
    return unchecked(live[slot]);
}

export function restoreMemory(slot: i32): void {
    const key = chunkKey(unchecked(slotCx[slot]), unchecked(slotCy[slot]));
    if (stored.has(key)) {
        unchecked(live[slot] = stored.get(key));
        stored.delete(key);
    } else {
        unchecked(live[slot] = null);
    }
}

export function storeMemory(slot: i32): void {
    const memory = unchecked(live[slot]);
    if (memory === null) return;
    stored.set(chunkKey(unchecked(slotCx[slot]), unchecked(slotCy[slot])), memory);
    unchecked(live[slot] = null);
}

export function reveal(points: StaticArray<f32>, floats: i32): void {
    if (floats < 6) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < floats; i += 2) {
        const x = <f64>unchecked(points[i]), y = <f64>unchecked(points[i + 1]);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }
    const lastCy = chunkOf(maxY), lastCx = chunkOf(maxX);
    for (let cy = chunkOf(minY); cy <= lastCy; cy++) {
        for (let cx = chunkOf(minX); cx <= lastCx; cx++) {
            const slot = slotAt(cx, cy);
            if (slot === NO_CHUNK) continue;
            let memory = unchecked(live[slot]);
            if (memory === null) {
                memory = new RememberedChunk(nextId++);
                unchecked(live[slot] = memory);
            }
            fillPolygon(memory.mask, MEMORY_SIZE, points, floats, <f64>cx * CHUNK_SIZE, <f64>cy * CHUNK_SIZE, WORLD_PIXELS_PER_MEMORY_PIXEL);
            memory.version++;
        }
    }
}

export function collectRememberedInView(viewCentreX: f64, viewCentreY: f64, halfViewWidth: f64, halfViewHeight: f64): i32 {
    inView = 0;
    const loaded = loadedChunkCount();
    for (let i = 0; i < loaded; i++) {
        const slot = unchecked(loadedSlots[i]);
        if (unchecked(live[slot]) === null) continue;
        const centreX = <f64>unchecked(slotCx[slot]) * CHUNK_SIZE + HALF_CHUNK;
        const centreY = <f64>unchecked(slotCy[slot]) * CHUNK_SIZE + HALF_CHUNK;
        if (Math.abs(centreX - viewCentreX) <= halfViewWidth + HALF_CHUNK && Math.abs(centreY - viewCentreY) <= halfViewHeight + HALF_CHUNK) {
            unchecked(inViewSlots[inView++] = slot);
        }
    }
    return inView;
}
