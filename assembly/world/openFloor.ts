import { CHUNK_SIZE, chunkOf } from './constants';
import { MAX_POINT_FLOATS, NO_CHUNK, chunkOpenFloor, chunkOpenFloorFloats, slotAt } from './chunks';
import { Random } from './random';

export const MAX_FOUND_FLOOR: i32 = 8192;

export const foundX = new StaticArray<f64>(MAX_FOUND_FLOOR);
export const foundY = new StaticArray<f64>(MAX_FOUND_FLOOR);
let found: i32 = 0;

export let pickedX: f64 = 0;
export let pickedY: f64 = 0;

export function foundCount(): i32 {
    return found;
}

export function findOpenFloorNear(x: f64, y: f64, radius: f64): i32 {
    found = 0;
    const radiusSquared = radius * radius;
    const lastCy = chunkOf(y + radius), lastCx = chunkOf(x + radius);
    for (let cy = chunkOf(y - radius); cy <= lastCy; cy++) {
        for (let cx = chunkOf(x - radius); cx <= lastCx; cx++) {
            const slot = slotAt(cx, cy);
            if (slot === NO_CHUNK) continue;
            const first = slot * MAX_POINT_FLOATS;
            const end = first + unchecked(chunkOpenFloorFloats[slot]);
            for (let i = first; i < end && found < MAX_FOUND_FLOOR; i += 2) {
                const pointX = <f64>unchecked(chunkOpenFloor[i]), pointY = <f64>unchecked(chunkOpenFloor[i + 1]);
                const dx = pointX - x, dy = pointY - y;
                if (dx * dx + dy * dy <= radiusSquared) {
                    unchecked(foundX[found] = pointX);
                    unchecked(foundY[found] = pointY);
                    found++;
                }
            }
        }
    }
    return found;
}

export function pickRandomOpenFloorNear(x: f64, y: f64, radius: f64, random: Random): bool {
    const radiusSquared = radius * radius;
    let seen: f64 = 0;
    const lastCy = chunkOf(y + radius), lastCx = chunkOf(x + radius);
    for (let cy = chunkOf(y - radius); cy <= lastCy; cy++) {
        for (let cx = chunkOf(x - radius); cx <= lastCx; cx++) {
            const slot = slotAt(cx, cy);
            if (slot === NO_CHUNK) continue;
            const first = slot * MAX_POINT_FLOATS;
            const end = first + unchecked(chunkOpenFloorFloats[slot]);
            for (let i = first; i < end; i += 2) {
                const pointX = <f64>unchecked(chunkOpenFloor[i]), pointY = <f64>unchecked(chunkOpenFloor[i + 1]);
                const dx = pointX - x, dy = pointY - y;
                if (dx * dx + dy * dy > radiusSquared) continue;
                seen++;
                if (random.next() * seen < 1) {
                    pickedX = pointX;
                    pickedY = pointY;
                }
            }
        }
    }
    return seen > 0;
}

export function pickSpawnPoint(): void {
    const centre = CHUNK_SIZE / 2;
    const count = findOpenFloorNear(centre, centre, CHUNK_SIZE);
    pickedX = centre;
    pickedY = centre;
    let nearest = Infinity;
    for (let i = 0; i < count; i++) {
        const distance = Math.hypot(unchecked(foundX[i]) - centre, unchecked(foundY[i]) - centre);
        if (distance < nearest) {
            nearest = distance;
            pickedX = unchecked(foundX[i]);
            pickedY = unchecked(foundY[i]);
        }
    }
}
