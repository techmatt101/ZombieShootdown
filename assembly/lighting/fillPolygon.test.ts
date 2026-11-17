import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { fillPolygon } from './fillPolygon';
import { Polygon } from './Polygon';

const SIZE: i32 = 10;
const SEEN: u8 = 255;

function seenPixels(mask: StaticArray<u8>): i32 {
    let seen = 0;
    for (let i = 0; i < mask.length; i++) {
        if (mask[i] === SEEN) seen++;
    }
    return seen;
}

function rectangle(left: f32, top: f32, right: f32, bottom: f32): Polygon {
    return Polygon.of([left, top, right, top, right, bottom, left, bottom]);
}

function emptyMask(): StaticArray<u8> {
    return new StaticArray<u8>(SIZE * SIZE);
}

describe('fillPolygon', () => {
    test('marks every pixel whose centre the polygon covers', () => {
        const mask = emptyMask();
        fillPolygon(mask, SIZE, rectangle(2, 2, 5, 5), 0, 0, 1);
        expect(seenPixels(mask)).equal(9);
        expect(mask[2 + 2 * SIZE]).equal(SEEN);
        expect(mask[4 + 4 * SIZE]).equal(SEEN);
        expect(mask[5 + 5 * SIZE]).equal(0);
    });

    test('follows sloped edges', () => {
        const mask = emptyMask();
        fillPolygon(mask, SIZE, Polygon.of([0, 0, 10, 0, 0, 10]), 0, 0, 1);
        expect(seenPixels(mask)).equal(45);
        expect(mask[8]).equal(SEEN);
        expect(mask[9]).equal(0);
    });

    test('clips the polygon to the mask', () => {
        const mask = emptyMask();
        fillPolygon(mask, SIZE, rectangle(-50, -50, 3, 3), 0, 0, 1);
        expect(seenPixels(mask)).equal(9);
        fillPolygon(mask, SIZE, rectangle(-50, -50, 50, 50), 0, 0, 1);
        expect(seenPixels(mask)).equal(SIZE * SIZE);
    });

    test('maps world space onto the mask through its origin and pixel size', () => {
        const mask = emptyMask();
        fillPolygon(mask, SIZE, rectangle(700, 350, 714, 364), 700, 300, 7);
        expect(seenPixels(mask)).equal(4);
        expect(mask[0 + 7 * SIZE]).equal(SEEN);
        expect(mask[1 + 8 * SIZE]).equal(SEEN);
    });

    test('ignores polygons with fewer than three points', () => {
        const mask = emptyMask();
        fillPolygon(mask, SIZE, Polygon.of([0, 0, 10, 10]), 0, 0, 1);
        expect(seenPixels(mask)).equal(0);
    });
});
