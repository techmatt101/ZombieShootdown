import { TILE_SIZE } from '../world/constants';
import { AI, COLLISION, entityBound, facing, height, isOn, posX, posY, width } from '../entities/store';
import { SHAPE_BOX, SHAPE_CIRCLE, anchorX, anchorY, bodyRadius, canSeePlayer, isSearching, isSight, lastSeenX, lastSeenY, lightSlot, shape, touching } from '../entities/components';
import { FIELD_OF_VIEW_HALF_ANGLE } from '../systems/ai';
import { frameLights, lightCount } from '../systems/lights';
import { polygonFloatCounts, polygons } from '../lighting/lightField';
import { camera } from '../game/camera';

export const DEBUG_CIRCLE: f32 = 0;
export const DEBUG_RECT: f32 = 1;
export const DEBUG_LINE: f32 = 2;
export const DEBUG_MARKER: f32 = 3;
export const DEBUG_CONE: f32 = 4;
export const DEBUG_DOT: f32 = 5;

export const COLOUR_UNTOUCHED: f32 = 0;
export const COLOUR_TOUCHING: f32 = 1;
export const COLOUR_SIGHT: f32 = 2;
export const COLOUR_LIGHT: f32 = 3;
export const COLOUR_SEEING: f32 = 4;
export const COLOUR_SEARCHING: f32 = 5;
export const COLOUR_WANDERING: f32 = 6;
export const COLOUR_CAMERA: f32 = 7;

export const FLOATS_PER_SHAPE: i32 = 8;
const RAY_ALPHA: f32 = 0.2;
const POINT_MARKER_SIZE: f64 = 3;
const LIGHT_POINT_SIZE: f64 = 4;
const VIEW_LENGTH: f64 = TILE_SIZE * 3;
const LAST_SEEN_MARKER: f64 = 8;
const CAMERA_DOT: f64 = 5;

export let debugShapes = new StaticArray<f32>(65536);
let shapeCount: i32 = 0;

export function debugShapeCount(): i32 {
    return shapeCount;
}

function add(kind: f32, colour: f32, alpha: f32, a: f64, b: f64, c: f64, d: f64, e: f64): void {
    if ((shapeCount + 1) * FLOATS_PER_SHAPE > debugShapes.length) {
        const grown = new StaticArray<f32>(debugShapes.length * 2);
        memory.copy(changetype<usize>(grown), changetype<usize>(debugShapes), <usize>debugShapes.length << 2);
        debugShapes = grown;
    }
    const offset = shapeCount * FLOATS_PER_SHAPE;
    unchecked(debugShapes[offset] = kind);
    unchecked(debugShapes[offset + 1] = colour);
    unchecked(debugShapes[offset + 2] = alpha);
    unchecked(debugShapes[offset + 3] = <f32>a);
    unchecked(debugShapes[offset + 4] = <f32>b);
    unchecked(debugShapes[offset + 5] = <f32>c);
    unchecked(debugShapes[offset + 6] = <f32>d);
    unchecked(debugShapes[offset + 7] = <f32>e);
    shapeCount++;
}

export function buildDebugShapes(): void {
    shapeCount = 0;
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (isOn(id, COLLISION)) addCollisionShape(id);
        if (isOn(id, AI)) addZombieSight(id);
    }
    addLitAreas();
    add(DEBUG_DOT, COLOUR_CAMERA, 1, camera.x, camera.y, CAMERA_DOT, 0, 0);
}

function addCollisionShape(id: i32): void {
    const colour = unchecked(touching[id]) ? COLOUR_TOUCHING : COLOUR_UNTOUCHED;
    const x = unchecked(posX[id]), y = unchecked(posY[id]);
    const bodyShape = unchecked(shape[id]);
    if (bodyShape === SHAPE_CIRCLE) {
        add(DEBUG_CIRCLE, colour, 1, x, y, unchecked(bodyRadius[id]), 0, 0);
    } else if (bodyShape === SHAPE_BOX) {
        add(DEBUG_RECT, colour, 1, x - unchecked(width[id]) / 2, y - unchecked(height[id]) / 2, unchecked(width[id]), unchecked(height[id]), 0);
    } else {
        add(DEBUG_RECT, colour, 1, x - POINT_MARKER_SIZE, y - POINT_MARKER_SIZE, POINT_MARKER_SIZE * 2, POINT_MARKER_SIZE * 2, 0);
    }
}

function addZombieSight(id: i32): void {
    const sees = unchecked(canSeePlayer[id]), searching = unchecked(isSearching[id]);
    const colour = sees ? COLOUR_SEEING : searching ? COLOUR_SEARCHING : COLOUR_WANDERING;
    const x = unchecked(posX[id]), y = unchecked(posY[id]), direction = unchecked(facing[id]);
    add(DEBUG_CONE, colour, 1, x, y, VIEW_LENGTH, direction - FIELD_OF_VIEW_HALF_ANGLE, direction + FIELD_OF_VIEW_HALF_ANGLE);
    if (searching && !sees) {
        const seenX = unchecked(lastSeenX[id]), seenY = unchecked(lastSeenY[id]);
        add(DEBUG_LINE, colour, 1, x, y, seenX, seenY, 0);
        add(DEBUG_LINE, colour, 1, seenX - LAST_SEEN_MARKER, seenY - LAST_SEEN_MARKER, seenX + LAST_SEEN_MARKER, seenY + LAST_SEEN_MARKER, 0);
        add(DEBUG_LINE, colour, 1, seenX + LAST_SEEN_MARKER, seenY - LAST_SEEN_MARKER, seenX - LAST_SEEN_MARKER, seenY + LAST_SEEN_MARKER, 0);
    }
}

function addLitAreas(): void {
    const count = lightCount();
    for (let i = 0; i < count; i++) {
        const id = unchecked(frameLights[i]);
        const slot = unchecked(lightSlot[id]);
        const floats = unchecked(polygonFloatCounts[slot]);
        if (floats < 2) continue;
        const points = unchecked(polygons[slot]);
        const colour = unchecked(isSight[id]) ? COLOUR_SIGHT : COLOUR_LIGHT;
        const originX = anchorX(id), originY = anchorY(id);
        for (let p = 0; p < floats; p += 2) {
            add(DEBUG_LINE, colour, RAY_ALPHA, originX, originY, unchecked(points[p]), unchecked(points[p + 1]), 0);
        }
        for (let p = 0; p < floats; p += 2) {
            const next = p + 2 === floats ? 0 : p + 2;
            add(DEBUG_LINE, colour, 1, unchecked(points[p]), unchecked(points[p + 1]), unchecked(points[next]), unchecked(points[next + 1]), 0);
            add(DEBUG_MARKER, colour, 1, unchecked(points[p]), unchecked(points[p + 1]), LIGHT_POINT_SIZE, 0, 0);
        }
    }
}

export function lightPointCount(): i32 {
    let points = 0;
    const count = lightCount();
    for (let i = 0; i < count; i++) {
        points += unchecked(polygonFloatCounts[lightSlot[frameLights[i]]]) / 2;
    }
    return points;
}
