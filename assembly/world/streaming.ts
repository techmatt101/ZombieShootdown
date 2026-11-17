import { TILE_COUNT, chunkOf } from './constants';
import { MAX_CHUNKS, NO_CHUNK, addCorner, addOpenFloor, chunkTiles, claimSlot, loadedChunkCount, loadedSlots, slotAt, slotCx, slotCy } from './chunks';
import { corners, cornerFloatCount, generateChunk, openFloor, openFloorFloatCount, tiles } from './generateChunk';

const LOAD_MARGIN_CHUNKS: i32 = 1;
const UNLOAD_MARGIN_CHUNKS: i32 = 2;

export const unloadList = new StaticArray<i32>(MAX_CHUNKS);
export const loadCx = new StaticArray<i32>(MAX_CHUNKS);
export const loadCy = new StaticArray<i32>(MAX_CHUNKS);
const loadDistance = new StaticArray<f64>(MAX_CHUNKS);

export function collectChunksToUnload(focusX: f64, focusY: f64, halfWidth: f64, halfHeight: f64): i32 {
    const minCx = chunkOf(focusX - halfWidth) - UNLOAD_MARGIN_CHUNKS;
    const maxCx = chunkOf(focusX + halfWidth) + UNLOAD_MARGIN_CHUNKS;
    const minCy = chunkOf(focusY - halfHeight) - UNLOAD_MARGIN_CHUNKS;
    const maxCy = chunkOf(focusY + halfHeight) + UNLOAD_MARGIN_CHUNKS;
    let count = 0;
    const loaded = loadedChunkCount();
    for (let i = 0; i < loaded; i++) {
        const slot = unchecked(loadedSlots[i]);
        const cx = unchecked(slotCx[slot]), cy = unchecked(slotCy[slot]);
        if (cx < minCx || cx > maxCx || cy < minCy || cy > maxCy) {
            unchecked(unloadList[count++] = slot);
        }
    }
    return count;
}

export function collectChunksToLoad(focusX: f64, focusY: f64, halfWidth: f64, halfHeight: f64): i32 {
    const minCx = chunkOf(focusX - halfWidth) - LOAD_MARGIN_CHUNKS;
    const maxCx = chunkOf(focusX + halfWidth) + LOAD_MARGIN_CHUNKS;
    const minCy = chunkOf(focusY - halfHeight) - LOAD_MARGIN_CHUNKS;
    const maxCy = chunkOf(focusY + halfHeight) + LOAD_MARGIN_CHUNKS;
    const centreCx = chunkOf(focusX), centreCy = chunkOf(focusY);
    let count = 0;
    for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
            if (count === MAX_CHUNKS || slotAt(cx, cy) !== NO_CHUNK) continue;
            insertByDistance(count, cx, cy, Math.hypot(<f64>(cx - centreCx), <f64>(cy - centreCy)));
            count++;
        }
    }
    return count;
}

function insertByDistance(count: i32, cx: i32, cy: i32, distance: f64): void {
    let at = count;
    while (at > 0 && unchecked(loadDistance[at - 1]) > distance) {
        unchecked(loadDistance[at] = loadDistance[at - 1]);
        unchecked(loadCx[at] = loadCx[at - 1]);
        unchecked(loadCy[at] = loadCy[at - 1]);
        at--;
    }
    unchecked(loadDistance[at] = distance);
    unchecked(loadCx[at] = cx);
    unchecked(loadCy[at] = cy);
}

export function loadGeneratedChunk(seed: i32, cx: i32, cy: i32): i32 {
    const slot = claimSlot(cx, cy);
    if (slot === NO_CHUNK) return NO_CHUNK;
    generateChunk(seed, cx, cy);
    memory.copy(changetype<usize>(chunkTiles) + <usize>(slot * TILE_COUNT), changetype<usize>(tiles), TILE_COUNT);
    const cornerFloats = cornerFloatCount();
    for (let i = 0; i < cornerFloats; i += 2) {
        addCorner(slot, unchecked(corners[i]), unchecked(corners[i + 1]));
    }
    const openFloorFloats = openFloorFloatCount();
    for (let i = 0; i < openFloorFloats; i += 2) {
        addOpenFloor(slot, unchecked(openFloor[i]), unchecked(openFloor[i + 1]));
    }
    return slot;
}
