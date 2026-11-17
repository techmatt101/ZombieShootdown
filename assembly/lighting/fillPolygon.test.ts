import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { fillPolygon } from './fillPolygon';
import { polygonOf, seenPixels } from '../testing/shapes';

const SIZE: i32 = 10;

function rectangle(left: f32, top: f32, right: f32, bottom: f32): StaticArray<f32> {
    return polygonOf([left, top, right, top, right, bottom, left, bottom]);
}

function fill(mask: StaticArray<u8>, points: StaticArray<f32>, left: f64 = 0, top: f64 = 0, pixelSize: f64 = 1): void {
    fillPolygon(mask, SIZE, points, points.length, left, top, pixelSize);
}

describe('fillPolygon', () => {
    test('marks every pixel whose centre the polygon covers', () => {
        const mask = new StaticArray<u8>(SIZE * SIZE);
        fill(mask, rectangle(2, 2, 5, 5));
        expect(seenPixels(mask)).equal(9);
        expect(mask[2 + 2 * SIZE]).equal(255);
        expect(mask[4 + 4 * SIZE]).equal(255);
        expect(mask[5 + 5 * SIZE]).equal(0);
    });

    test('follows sloped edges', () => {
        const mask = new StaticArray<u8>(SIZE * SIZE);
        fill(mask, polygonOf([0, 0, 10, 0, 0, 10]));
        expect(seenPixels(mask)).equal(45);
        expect(mask[8]).equal(255);
        expect(mask[9]).equal(0);
    });

    test('clips the polygon to the mask', () => {
        const mask = new StaticArray<u8>(SIZE * SIZE);
        fill(mask, rectangle(-50, -50, 3, 3));
        expect(seenPixels(mask)).equal(9);
        fill(mask, rectangle(-50, -50, 50, 50));
        expect(seenPixels(mask)).equal(SIZE * SIZE);
    });

    test('maps world space onto the mask through its origin and pixel size', () => {
        const mask = new StaticArray<u8>(SIZE * SIZE);
        fill(mask, rectangle(700, 350, 714, 364), 700, 300, 7);
        expect(seenPixels(mask)).equal(4);
        expect(mask[0 + 7 * SIZE]).equal(255);
        expect(mask[1 + 8 * SIZE]).equal(255);
    });

    test('ignores polygons with fewer than three points', () => {
        const mask = new StaticArray<u8>(SIZE * SIZE);
        fill(mask, polygonOf([0, 0, 10, 10]));
        expect(seenPixels(mask)).equal(0);
    });
});
