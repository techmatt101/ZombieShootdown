import { tileMapVersion } from '../world/tileMap';
import { computeVisibilityPolygon, polygon } from './visibility';
import { reveal } from './mapMemory';

export const MAX_LIGHT_SLOTS: i32 = 1024;
const MIN_LIGHT_MOVEMENT: f64 = 0.5;
const MIN_AIM_TURN: f64 = 0.01;
const INITIAL_POLYGON_FLOATS: i32 = 128;
const NOT_CACHED: i32 = -1;

const cachedX = new StaticArray<f64>(MAX_LIGHT_SLOTS);
const cachedY = new StaticArray<f64>(MAX_LIGHT_SLOTS);
const cachedDirection = new StaticArray<f64>(MAX_LIGHT_SLOTS);
const cachedRadius = new StaticArray<f64>(MAX_LIGHT_SLOTS);
const cachedVersion = new StaticArray<i32>(MAX_LIGHT_SLOTS);
export const polygons = new StaticArray<StaticArray<f32>>(MAX_LIGHT_SLOTS);
export const polygonFloatCounts = new StaticArray<i32>(MAX_LIGHT_SLOTS);
const freeLightSlots = new StaticArray<i32>(MAX_LIGHT_SLOTS);
let freeCount: i32 = 0;
let fieldVersion: i32 = 0;

clearLightField();

export function clearLightField(): void {
    freeCount = 0;
    for (let slot = MAX_LIGHT_SLOTS - 1; slot >= 0; slot--) {
        unchecked(freeLightSlots[freeCount++] = slot);
        unchecked(cachedVersion[slot] = NOT_CACHED);
        unchecked(polygonFloatCounts[slot] = 0);
        if (changetype<usize>(unchecked(polygons[slot])) === 0) {
            unchecked(polygons[slot] = new StaticArray<f32>(INITIAL_POLYGON_FLOATS));
        }
    }
}

export function lightFieldVersion(): i32 {
    return fieldVersion;
}

export function claimLightSlot(): i32 {
    const slot = unchecked(freeLightSlots[--freeCount]);
    unchecked(cachedVersion[slot] = NOT_CACHED);
    unchecked(polygonFloatCounts[slot] = 0);
    return slot;
}

export function releaseLightSlot(slot: i32): void {
    unchecked(freeLightSlots[freeCount++] = slot);
}

export function refreshLitArea(slot: i32, x: f64, y: f64, radius: f64, hasCone: bool, direction: f64, halfAngle: f64, isSight: bool): bool {
    const aim = hasCone ? direction : 0;
    const version = tileMapVersion();
    const isCurrent = unchecked(cachedVersion[slot]) === version
        && unchecked(cachedRadius[slot]) === radius
        && Math.hypot(x - unchecked(cachedX[slot]), y - unchecked(cachedY[slot])) <= MIN_LIGHT_MOVEMENT
        && Math.abs(aim - unchecked(cachedDirection[slot])) <= MIN_AIM_TURN;
    if (isCurrent) return false;

    const floats = computeVisibilityPolygon(x, y, radius, hasCone, aim, halfAngle);
    let stored = unchecked(polygons[slot]);
    if (stored.length < floats) {
        stored = new StaticArray<f32>(floats * 2);
        unchecked(polygons[slot] = stored);
    }
    memory.copy(changetype<usize>(stored), changetype<usize>(polygon), <usize>floats << 2);
    unchecked(polygonFloatCounts[slot] = floats);
    unchecked(cachedX[slot] = x);
    unchecked(cachedY[slot] = y);
    unchecked(cachedDirection[slot] = aim);
    unchecked(cachedRadius[slot] = radius);
    unchecked(cachedVersion[slot] = version);
    fieldVersion++;
    if (isSight) {
        reveal(stored, floats);
    }
    return true;
}

