export const MAX_ENTITIES: i32 = 2048;
export const NO_ENTITY: i32 = -1;

export const KIND_NONE: u8 = 0;
export const KIND_PLAYER: u8 = 1;
export const KIND_TORCH: u8 = 2;
export const KIND_GUN: u8 = 3;
export const KIND_BULLET: u8 = 4;
export const KIND_MUZZLE_FLASH: u8 = 5;
export const KIND_ZOMBIE: u8 = 6;
export const KIND_DEAD_ZOMBIE: u8 = 7;
export const KIND_LAMP: u8 = 8;
export const KIND_WALL_LIGHT: u8 = 9;
export const KIND_DOOR: u8 = 10;
export const KIND_BUNNY: u8 = 11;

export const MOVEMENT: u32 = 1 << 0;
export const COLLISION: u32 = 1 << 1;
export const HEALTH: u32 = 1 << 2;
export const DAMAGE: u32 = 1 << 3;
export const LIGHT: u32 = 1 << 4;
export const SPRITE: u32 = 1 << 5;
export const SHADOW: u32 = 1 << 6;
export const AI: u32 = 1 << 7;
export const ANIMATION: u32 = 1 << 8;
export const FLICKER: u32 = 1 << 9;
export const LAMP: u32 = 1 << 10;
export const MUZZLE_FLASH: u32 = 1 << 11;
export const DOOR: u32 = 1 << 12;
export const INTERACTABLE: u32 = 1 << 13;

export const alive = new StaticArray<bool>(MAX_ENTITIES);
export const kind = new StaticArray<u8>(MAX_ENTITIES);
export const components = new StaticArray<u32>(MAX_ENTITIES);
export const disabled = new StaticArray<u32>(MAX_ENTITIES);
export const posX = new StaticArray<f64>(MAX_ENTITIES);
export const posY = new StaticArray<f64>(MAX_ENTITIES);
export const facing = new StaticArray<f64>(MAX_ENTITIES);
export const width = new StaticArray<f64>(MAX_ENTITIES);
export const height = new StaticArray<f64>(MAX_ENTITIES);
export const homeSlot = new StaticArray<i32>(MAX_ENTITIES);
export const spawnKey = new StaticArray<u64>(MAX_ENTITIES);

const freeIds = new StaticArray<i32>(MAX_ENTITIES);
let freeCount: i32 = 0;
let highWater: i32 = 0;
let liveCount: i32 = 0;

const pendingRemoval = new StaticArray<i32>(MAX_ENTITIES);
let pendingCount: i32 = 0;

let onRemove: (id: i32) => void = ignoreRemoval;

function ignoreRemoval(id: i32): void {}

clearEntities();

export function clearEntities(): void {
    for (let id = 0; id < MAX_ENTITIES; id++) {
        unchecked(alive[id] = false);
    }
    freeCount = 0;
    highWater = 0;
    liveCount = 0;
    pendingCount = 0;
}

export function setRemovalHook(hook: (id: i32) => void): void {
    onRemove = hook;
}

export function entityBound(): i32 {
    return highWater;
}

export function liveEntityCount(): i32 {
    return liveCount;
}

export function createEntity(entityKind: u8, x: f64, y: f64, boxWidth: f64, boxHeight: f64): i32 {
    let id: i32;
    if (freeCount > 0) {
        id = unchecked(freeIds[--freeCount]);
    } else if (highWater < MAX_ENTITIES) {
        id = highWater++;
    } else {
        return NO_ENTITY;
    }
    unchecked(alive[id] = true);
    unchecked(kind[id] = entityKind);
    unchecked(components[id] = 0);
    unchecked(disabled[id] = 0);
    unchecked(posX[id] = x);
    unchecked(posY[id] = y);
    unchecked(facing[id] = 0);
    unchecked(width[id] = boxWidth);
    unchecked(height[id] = boxHeight);
    unchecked(homeSlot[id] = -1);
    unchecked(spawnKey[id] = 0);
    liveCount++;
    return id;
}

export function removeLater(id: i32): void {
    if (!unchecked(alive[id])) return;
    unchecked(disabled[id] = 0xffffffff);
    unchecked(pendingRemoval[pendingCount++] = id);
}

export function removeNow(id: i32): void {
    if (!unchecked(alive[id])) return;
    onRemove(id);
    unchecked(alive[id] = false);
    unchecked(kind[id] = KIND_NONE);
    unchecked(components[id] = 0);
    unchecked(freeIds[freeCount++] = id);
    liveCount--;
}

export function flushRemovals(): void {
    for (let i = 0; i < pendingCount; i++) {
        removeNow(unchecked(pendingRemoval[i]));
    }
    pendingCount = 0;
}

export function addComponents(id: i32, bits: u32): void {
    unchecked(components[id] |= bits);
}

export function has(id: i32, bits: u32): bool {
    return (unchecked(components[id]) & bits) === bits;
}

export function isOn(id: i32, bits: u32): bool {
    return unchecked(alive[id]) && (unchecked(components[id]) & bits) === bits && (unchecked(disabled[id]) & bits) === 0;
}

export function setEnabled(id: i32, bits: u32, isEnabled: bool): void {
    if (isEnabled) {
        unchecked(disabled[id] &= ~bits);
    } else {
        unchecked(disabled[id] |= bits);
    }
}

export function moveTo(id: i32, x: f64, y: f64): void {
    unchecked(posX[id] = x);
    unchecked(posY[id] = y);
}
