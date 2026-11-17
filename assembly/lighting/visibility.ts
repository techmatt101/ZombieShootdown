import { TILE_SIZE, chunkOf } from '../world/constants';
import { MAX_POINT_FLOATS, NO_CHUNK, chunkCornerFloats, chunkCorners, slotAt } from '../world/chunks';
import { isSolidTile } from '../world/tileMap';
import { castRay } from '../world/raycast';

const CORNER_RAY_OFFSET: f64 = 0.00001;
const SAME_ANGLE: f64 = 1e-9;
const RIM_RAY_COUNT: i32 = 24;
const FULL_TURN: f64 = Math.PI * 2;
const LIT_SURFACE_DEPTH: f64 = 16;
const INITIAL_RAY_CAPACITY: i32 = 1024;
const MIN_ARC_RIM_RAYS: i32 = 2;
const FULL_CIRCLE_HALF_ANGLE: f64 = Math.PI;
const INSERTION_SORT_SIZE: i32 = 16;

export const HIDDEN: i32 = 0;
export const FACED: i32 = 1;
export const GRAZED: i32 = 2;

let angles = new StaticArray<f64>(INITIAL_RAY_CAPACITY);
let angleCount: i32 = 0;
let arcDirection: f64 = 0;
let arcHalfAngle: f64 = FULL_CIRCLE_HALF_ANGLE;

export let polygon = new StaticArray<f32>(INITIAL_RAY_CAPACITY * 2);
export let polygonFloats: i32 = 0;

export function computeVisibilityPolygon(originX: f64, originY: f64, radius: f64, hasArc: bool, direction: f64, halfAngle: f64): i32 {
    arcDirection = hasArc ? direction : 0;
    arcHalfAngle = hasArc ? Math.min(halfAngle, FULL_CIRCLE_HALF_ANGLE) : FULL_CIRCLE_HALF_ANGLE;
    const isCone = arcHalfAngle < FULL_CIRCLE_HALF_ANGLE;
    angleCount = 0;
    aimAtCornersNear(originX, originY, radius);
    if (isCone) {
        addArcRim();
    } else {
        for (let i = 0; i < RIM_RAY_COUNT; i++) {
            addAngle(-Math.PI + (<f64>i / <f64>RIM_RAY_COUNT) * FULL_TURN);
        }
    }
    sortAngles(0, angleCount - 1);
    const rayCount = countDistinct();
    const originPoints: i32 = isCone ? 1 : 0;
    ensurePolygonCapacity((rayCount + originPoints) * 2);

    let point = 0;
    if (isCone) {
        unchecked(polygon[point++] = <f32>originX);
        unchecked(polygon[point++] = <f32>originY);
    }
    let previous = -Infinity;
    for (let i = 0; i < angleCount; i++) {
        const turn = unchecked(angles[i]);
        if (turn - previous <= SAME_ANGLE) continue;
        previous = turn;
        const angle = arcDirection + turn;
        const directionX = Math.cos(angle), directionY = Math.sin(angle);
        const hitDistance = castRay(originX, originY, directionX, directionY, radius);
        const distance = hitDistance < radius ? Math.min(hitDistance + LIT_SURFACE_DEPTH, radius) : radius;
        unchecked(polygon[point++] = <f32>(originX + directionX * distance));
        unchecked(polygon[point++] = <f32>(originY + directionY * distance));
    }
    polygonFloats = point;
    return point;
}

function aimAtCornersNear(originX: f64, originY: f64, radius: f64): void {
    const radiusSquared = radius * radius;
    const lastCy = chunkOf(originY + radius), lastCx = chunkOf(originX + radius);
    for (let cy = chunkOf(originY - radius); cy <= lastCy; cy++) {
        for (let cx = chunkOf(originX - radius); cx <= lastCx; cx++) {
            const slot = slotAt(cx, cy);
            if (slot === NO_CHUNK) continue;
            const first = slot * MAX_POINT_FLOATS;
            const end = first + unchecked(chunkCornerFloats[slot]);
            for (let i = first; i < end; i += 2) {
                const cornerX = <f64>unchecked(chunkCorners[i]), cornerY = <f64>unchecked(chunkCorners[i + 1]);
                const towardsX = cornerX - originX, towardsY = cornerY - originY;
                if (towardsX * towardsX + towardsY * towardsY <= radiusSquared) {
                    aimAtCorner(cornerX, cornerY, towardsX, towardsY);
                }
            }
        }
    }
}

function aimAtCorner(cornerX: f64, cornerY: f64, towardsX: f64, towardsY: f64): void {
    const sight = cornerSight(cornerX, cornerY, towardsX, towardsY);
    if (sight === HIDDEN) return;
    const angle = Math.atan2(towardsY, towardsX);
    if (sight === GRAZED) {
        addAngle(angle - CORNER_RAY_OFFSET);
        addAngle(angle + CORNER_RAY_OFFSET);
    } else {
        addAngle(angle);
    }
}

export function cornerSight(cornerX: f64, cornerY: f64, towardsX: f64, towardsY: f64): i32 {
    if (towardsX === 0 || towardsY === 0) return GRAZED;
    const vertexX = <i32>Math.round(cornerX / TILE_SIZE), vertexY = <i32>Math.round(cornerY / TILE_SIZE);
    const behindX = towardsX > 0 ? vertexX - 1 : vertexX;
    const behindY = towardsY > 0 ? vertexY - 1 : vertexY;
    const aheadX = towardsX > 0 ? vertexX : vertexX - 1;
    const aheadY = towardsY > 0 ? vertexY : vertexY - 1;
    if (isSolidTile(behindX, behindY)) return HIDDEN;
    const isOneSideOpen = isSolidTile(aheadX, behindY) !== isSolidTile(behindX, aheadY);
    return isOneSideOpen ? GRAZED : FACED;
}

function addArcRim(): void {
    const rimRays = max(MIN_ARC_RIM_RAYS, <i32>Math.ceil(<f64>RIM_RAY_COUNT * (2 * arcHalfAngle) / FULL_TURN) + 1);
    for (let i = 0; i < rimRays; i++) {
        addAngle(arcDirection - arcHalfAngle + (<f64>i / <f64>(rimRays - 1)) * 2 * arcHalfAngle);
    }
}

function turnFromArcCentre(angle: f64): f64 {
    const turn = angle - arcDirection;
    return turn - FULL_TURN * Math.floor((turn + Math.PI) / FULL_TURN);
}

function addAngle(angle: f64): void {
    const turn = turnFromArcCentre(angle);
    if (Math.abs(turn) > arcHalfAngle + SAME_ANGLE) return;
    if (angleCount === angles.length) {
        const grown = new StaticArray<f64>(angles.length * 2);
        memory.copy(changetype<usize>(grown), changetype<usize>(angles), <usize>angles.length << 3);
        angles = grown;
    }
    unchecked(angles[angleCount++] = turn);
}

function ensurePolygonCapacity(floats: i32): void {
    if (polygon.length >= floats) return;
    let capacity = polygon.length;
    while (capacity < floats) capacity *= 2;
    polygon = new StaticArray<f32>(capacity);
}

function countDistinct(): i32 {
    let count = 0;
    let previous = -Infinity;
    for (let i = 0; i < angleCount; i++) {
        if (unchecked(angles[i]) - previous > SAME_ANGLE) {
            count++;
            previous = unchecked(angles[i]);
        }
    }
    return count;
}

function sortAngles(low: i32, high: i32): void {
    while (high - low > INSERTION_SORT_SIZE) {
        const pivot = medianOfThree(low, (low + high) >>> 1, high);
        let left = low, right = high;
        while (left <= right) {
            while (unchecked(angles[left]) < pivot) left++;
            while (unchecked(angles[right]) > pivot) right--;
            if (left <= right) {
                swapAngles(left, right);
                left++;
                right--;
            }
        }
        if (right - low < high - left) {
            sortAngles(low, right);
            low = left;
        } else {
            sortAngles(left, high);
            high = right;
        }
    }
    insertionSortAngles(low, high);
}

function medianOfThree(a: i32, b: i32, c: i32): f64 {
    const first = unchecked(angles[a]), middle = unchecked(angles[b]), last = unchecked(angles[c]);
    if (first < middle) {
        if (middle < last) return middle;
        return first < last ? last : first;
    }
    if (first < last) return first;
    return middle < last ? last : middle;
}

function swapAngles(a: i32, b: i32): void {
    const held = unchecked(angles[a]);
    unchecked(angles[a] = angles[b]);
    unchecked(angles[b] = held);
}

function insertionSortAngles(low: i32, high: i32): void {
    for (let i = low + 1; i <= high; i++) {
        const value = unchecked(angles[i]);
        let j = i - 1;
        while (j >= low && unchecked(angles[j]) > value) {
            unchecked(angles[j + 1] = angles[j]);
            j--;
        }
        unchecked(angles[j + 1] = value);
    }
}
