import { computeVisibilityPolygon, polygon } from '../lighting/visibility';
import { fillPolygon } from '../lighting/fillPolygon';
import { loadGenerated } from './worlds';

const MASK_SIZE: i32 = 96;
const mask = new StaticArray<u8>(MASK_SIZE * MASK_SIZE);

export function loadWorld(seed: i32, radiusInChunks: i32): void {
    loadGenerated(seed, radiusInChunks);
}

export function visibility(x: f64, y: f64, radius: f64, hasArc: bool, direction: f64, halfAngle: f64): i32 {
    return computeVisibilityPolygon(x, y, radius, hasArc, direction, halfAngle);
}

export function polygonPointer(): usize {
    return changetype<usize>(polygon);
}

export function fillVisible(floats: i32, left: f64, top: f64, pixelSize: f64): usize {
    memory.fill(changetype<usize>(mask), 0, MASK_SIZE * MASK_SIZE);
    fillPolygon(mask, MASK_SIZE, polygon, floats, left, top, pixelSize);
    return changetype<usize>(mask);
}
