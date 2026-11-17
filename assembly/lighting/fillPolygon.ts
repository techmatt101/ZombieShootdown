import { Polygon } from './Polygon';

const SEEN: u8 = 255;
const PIXEL_CENTRE: f64 = 0.5;

let crossings = new StaticArray<f64>(64);

export function fillPolygon(mask: StaticArray<u8>, size: i32, polygon: Polygon, left: f64, top: f64, pixelSize: f64): void {
    const points = polygon.points, floats = polygon.floats;
    const pointCount = floats / 2;
    if (pointCount < 3) return;

    let minY = Infinity, maxY = -Infinity;
    for (let i = 1; i < floats; i += 2) {
        const y = <f64>unchecked(points[i]);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }
    const firstRow = max(0, <i32>Math.ceil((minY - top) / pixelSize - PIXEL_CENTRE));
    const lastRow = min(size - 1, <i32>Math.floor((maxY - top) / pixelSize - PIXEL_CENTRE));
    if (crossings.length < pointCount) {
        crossings = new StaticArray<f64>(pointCount * 2);
    }

    for (let row = firstRow; row <= lastRow; row++) {
        const y = top + (<f64>row + PIXEL_CENTRE) * pixelSize;
        const count = findCrossings(points, floats, y);
        sortAscending(count);
        for (let i = 0; i + 1 < count; i += 2) {
            fillSpan(mask, row * size, size, unchecked(crossings[i]), unchecked(crossings[i + 1]), left, pixelSize);
        }
    }
}

function findCrossings(points: StaticArray<f32>, floats: i32, y: f64): i32 {
    let count = 0;
    let previousX = <f64>unchecked(points[floats - 2]), previousY = <f64>unchecked(points[floats - 1]);
    for (let i = 0; i < floats; i += 2) {
        const x = <f64>unchecked(points[i]), pointY = <f64>unchecked(points[i + 1]);
        if ((pointY <= y) !== (previousY <= y)) {
            unchecked(crossings[count++] = <f64><f32>(previousX + (y - previousY) * (x - previousX) / (pointY - previousY)));
        }
        previousX = x;
        previousY = pointY;
    }
    return count;
}

function sortAscending(count: i32): void {
    for (let i = 1; i < count; i++) {
        const value = unchecked(crossings[i]);
        let j = i - 1;
        while (j >= 0 && unchecked(crossings[j]) > value) {
            unchecked(crossings[j + 1] = crossings[j]);
            j--;
        }
        unchecked(crossings[j + 1] = value);
    }
}

function fillSpan(mask: StaticArray<u8>, rowStart: i32, size: i32, startX: f64, endX: f64, left: f64, pixelSize: f64): void {
    const firstColumn = max(0, <i32>Math.ceil((startX - left) / pixelSize - PIXEL_CENTRE));
    const lastColumn = min(size - 1, <i32>Math.ceil((endX - left) / pixelSize - PIXEL_CENTRE) - 1);
    for (let column = firstColumn; column <= lastColumn; column++) {
        unchecked(mask[rowStart + column] = SEEN);
    }
}
