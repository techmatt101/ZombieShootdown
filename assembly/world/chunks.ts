import { TILE_COUNT } from './constants';

export const MAX_CHUNKS: i32 = 192;
export const NO_CHUNK: i32 = -1;
export const MAX_POINT_FLOATS: i32 = TILE_COUNT * 2;

const TABLE_SIZE: i32 = 512;
const TABLE_MASK: i32 = TABLE_SIZE - 1;
const EMPTY: i32 = -1;

const tableCx = new StaticArray<i32>(TABLE_SIZE);
const tableCy = new StaticArray<i32>(TABLE_SIZE);
const tableSlot = new StaticArray<i32>(TABLE_SIZE);

export const slotCx = new StaticArray<i32>(MAX_CHUNKS);
export const slotCy = new StaticArray<i32>(MAX_CHUNKS);
export const chunkTiles = new StaticArray<u8>(MAX_CHUNKS * TILE_COUNT);
export const chunkCorners = new StaticArray<f32>(MAX_CHUNKS * MAX_POINT_FLOATS);
export const chunkCornerFloats = new StaticArray<i32>(MAX_CHUNKS);
export const chunkOpenFloor = new StaticArray<f32>(MAX_CHUNKS * MAX_POINT_FLOATS);
export const chunkOpenFloorFloats = new StaticArray<i32>(MAX_CHUNKS);

export const loadedSlots = new StaticArray<i32>(MAX_CHUNKS);
const listIndexOf = new StaticArray<i32>(MAX_CHUNKS);
const freeSlots = new StaticArray<i32>(MAX_CHUNKS);
let freeCount: i32 = 0;
let loaded: i32 = 0;
let version: i32 = 0;

clearChunks();

export function clearChunks(): void {
    for (let i = 0; i < TABLE_SIZE; i++) {
        unchecked(tableSlot[i] = EMPTY);
    }
    freeCount = 0;
    for (let slot = MAX_CHUNKS - 1; slot >= 0; slot--) {
        unchecked(freeSlots[freeCount++] = slot);
    }
    loaded = 0;
    version++;
}

export function loadedChunkCount(): i32 {
    return loaded;
}

export function chunksVersion(): i32 {
    return version;
}

export function bumpChunksVersion(): void {
    version++;
}

function tableIndexOf(cx: i32, cy: i32): i32 {
    const hash: u32 = (<u32>cx * 0x9e3779b1) ^ (<u32>cy * 0x85ebca6b);
    return <i32>((hash ^ (hash >> 15)) & <u32>TABLE_MASK);
}

export function slotAt(cx: i32, cy: i32): i32 {
    let index = tableIndexOf(cx, cy);
    while (true) {
        const slot = unchecked(tableSlot[index]);
        if (slot === EMPTY) return NO_CHUNK;
        if (unchecked(tableCx[index]) === cx && unchecked(tableCy[index]) === cy) return slot;
        index = (index + 1) & TABLE_MASK;
    }
}

export function claimSlot(cx: i32, cy: i32): i32 {
    if (freeCount === 0 || slotAt(cx, cy) !== NO_CHUNK) return NO_CHUNK;
    const slot = unchecked(freeSlots[--freeCount]);
    let index = tableIndexOf(cx, cy);
    while (unchecked(tableSlot[index]) !== EMPTY) {
        index = (index + 1) & TABLE_MASK;
    }
    unchecked(tableCx[index] = cx);
    unchecked(tableCy[index] = cy);
    unchecked(tableSlot[index] = slot);
    unchecked(slotCx[slot] = cx);
    unchecked(slotCy[slot] = cy);
    unchecked(chunkCornerFloats[slot] = 0);
    unchecked(chunkOpenFloorFloats[slot] = 0);
    memory.fill(changetype<usize>(chunkTiles) + <usize>(slot * TILE_COUNT), 0, TILE_COUNT);
    unchecked(listIndexOf[slot] = loaded);
    unchecked(loadedSlots[loaded++] = slot);
    version++;
    return slot;
}

export function releaseSlot(slot: i32): void {
    removeFromTable(unchecked(slotCx[slot]), unchecked(slotCy[slot]));
    const listIndex = unchecked(listIndexOf[slot]);
    const last = unchecked(loadedSlots[--loaded]);
    unchecked(loadedSlots[listIndex] = last);
    unchecked(listIndexOf[last] = listIndex);
    unchecked(freeSlots[freeCount++] = slot);
    version++;
}

function removeFromTable(cx: i32, cy: i32): void {
    let index = tableIndexOf(cx, cy);
    while (unchecked(tableSlot[index]) !== EMPTY) {
        if (unchecked(tableCx[index]) === cx && unchecked(tableCy[index]) === cy) break;
        index = (index + 1) & TABLE_MASK;
    }
    if (unchecked(tableSlot[index]) === EMPTY) return;
    unchecked(tableSlot[index] = EMPTY);
    let next = (index + 1) & TABLE_MASK;
    while (unchecked(tableSlot[next]) !== EMPTY) {
        const nextCx = unchecked(tableCx[next]);
        const nextCy = unchecked(tableCy[next]);
        const nextSlot = unchecked(tableSlot[next]);
        unchecked(tableSlot[next] = EMPTY);
        let home = tableIndexOf(nextCx, nextCy);
        while (unchecked(tableSlot[home]) !== EMPTY) {
            home = (home + 1) & TABLE_MASK;
        }
        unchecked(tableCx[home] = nextCx);
        unchecked(tableCy[home] = nextCy);
        unchecked(tableSlot[home] = nextSlot);
        next = (next + 1) & TABLE_MASK;
    }
}

export function setChunkTile(slot: i32, index: i32, tile: u8): void {
    unchecked(chunkTiles[slot * TILE_COUNT + index] = tile);
}

export function addCorner(slot: i32, x: f32, y: f32): void {
    const offset = slot * MAX_POINT_FLOATS + unchecked(chunkCornerFloats[slot]);
    unchecked(chunkCorners[offset] = x);
    unchecked(chunkCorners[offset + 1] = y);
    unchecked(chunkCornerFloats[slot] += 2);
}

export function addOpenFloor(slot: i32, x: f32, y: f32): void {
    const offset = slot * MAX_POINT_FLOATS + unchecked(chunkOpenFloorFloats[slot]);
    unchecked(chunkOpenFloor[offset] = x);
    unchecked(chunkOpenFloor[offset + 1] = y);
    unchecked(chunkOpenFloorFloats[slot] += 2);
}
