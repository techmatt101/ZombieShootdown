import { NO_CHUNK, releaseSlot, slotCx, slotCy } from '../world/chunks';
import { collectChunksToLoad, collectChunksToUnload, loadCx, loadCy, loadGeneratedChunk, unloadList } from '../world/streaming';
import { restoreMemory, storeMemory } from '../lighting/mapMemory';
import { forgetChunkBitmap } from '../render/frame';
import { depopulateChunk, populateChunk } from './spawners';
import { populateWithZombies, releaseZombiesIn } from './ambient';
import { recycleZombiesLeftIn } from './waves';
import { EVENT_CHUNK_LOADED, EVENT_CHUNK_UNLOADED, pushEvent } from './events';
import { MODE_AMBIENT, MODE_WAVES, game } from './state';

const UNLIMITED: i32 = 1 << 30;
export const LOADS_PER_STEP: i32 = 6;

export function streamWorld(focusX: f64, focusY: f64, halfWidth: f64, halfHeight: f64, maxLoads: i32): void {
    const unloads = collectChunksToUnload(focusX, focusY, halfWidth, halfHeight);
    for (let i = 0; i < unloads; i++) {
        unloadChunk(unchecked(unloadList[i]));
    }
    const loads = min(collectChunksToLoad(focusX, focusY, halfWidth, halfHeight), maxLoads);
    for (let i = 0; i < loads; i++) {
        loadChunk(unchecked(loadCx[i]), unchecked(loadCy[i]));
    }
}

export function loadAllAround(focusX: f64, focusY: f64, halfWidth: f64, halfHeight: f64): void {
    streamWorld(focusX, focusY, halfWidth, halfHeight, UNLIMITED);
}

function loadChunk(cx: i32, cy: i32): void {
    const slot = loadGeneratedChunk(game.seed, cx, cy);
    if (slot === NO_CHUNK) return;
    restoreMemory(slot);
    populateChunk(slot, cx, cy);
    if (game.mode === MODE_AMBIENT) {
        populateWithZombies(cx, cy);
    }
    pushEvent(EVENT_CHUNK_LOADED, slot, cx, cy);
}

function unloadChunk(slot: i32): void {
    const cx = unchecked(slotCx[slot]), cy = unchecked(slotCy[slot]);
    storeMemory(slot);
    forgetChunkBitmap(slot);
    releaseSlot(slot);
    if (game.mode === MODE_AMBIENT) {
        releaseZombiesIn(cx, cy);
    } else if (game.mode === MODE_WAVES) {
        recycleZombiesLeftIn(cx, cy);
    }
    depopulateChunk(slot);
    pushEvent(EVENT_CHUNK_UNLOADED, slot, cx, cy);
}
