import { CHUNK_SHIFT, FLOOR, LAST_TILE, ROCK, TILE_COUNT } from './constants';
import { NO_CHUNK, chunkTiles, chunksVersion, slotAt } from './chunks';

let edits: i32 = 0;
let cachedSlot: i32 = NO_CHUNK;
let cachedCx: i32 = 0;
let cachedCy: i32 = 0;
let cachedLayout: i32 = -1;

export function tileMapVersion(): i32 {
    return chunksVersion() + edits;
}

function slotOfTile(tileX: i32, tileY: i32): i32 {
    const cx = tileX >> CHUNK_SHIFT;
    const cy = tileY >> CHUNK_SHIFT;
    const layout = chunksVersion();
    if (cachedLayout === layout && cachedCx === cx && cachedCy === cy) {
        return cachedSlot;
    }
    cachedSlot = slotAt(cx, cy);
    cachedCx = cx;
    cachedCy = cy;
    cachedLayout = layout;
    return cachedSlot;
}

function tileOffset(slot: i32, tileX: i32, tileY: i32): i32 {
    return slot * TILE_COUNT + (tileX & LAST_TILE) + ((tileY & LAST_TILE) << CHUNK_SHIFT);
}

export function tileAt(tileX: i32, tileY: i32): u8 {
    const slot = slotOfTile(tileX, tileY);
    if (slot === NO_CHUNK) return ROCK;
    return unchecked(chunkTiles[tileOffset(slot, tileX, tileY)]);
}

export function isSolidTile(tileX: i32, tileY: i32): bool {
    return tileAt(tileX, tileY) !== FLOOR;
}

export function setTile(tileX: i32, tileY: i32, tile: u8): void {
    const slot = slotOfTile(tileX, tileY);
    if (slot === NO_CHUNK) return;
    unchecked(chunkTiles[tileOffset(slot, tileX, tileY)] = tile);
    edits++;
    cachedLayout = -1;
}
