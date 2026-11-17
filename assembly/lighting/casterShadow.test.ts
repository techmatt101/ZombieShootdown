import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { FLOATS_PER_CASTER_SHADOW, casterShadow } from './casterShadow';

const LIGHT_RADIUS: f64 = 500;
const OFFSET: i32 = 2;

const out = new StaticArray<f32>(FLOATS_PER_CASTER_SHADOW + 4);
let end: i32 = 0;

function shadowFrom(lightX: f64, lightY: f64, x: f64, y: f64, radius: f64 = 20): void {
    for (let i = 0; i < out.length; i++) out[i] = -1;
    end = casterShadow(lightX, lightY, LIGHT_RADIUS, x, y, radius, out, OFFSET);
}

function cross(ax: f64, ay: f64, bx: f64, by: f64, px: f64, py: f64): f64 {
    return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

function isShadowed(x: f64, y: f64): bool {
    for (let i = OFFSET; i < end; i += 6) {
        const ab = cross(out[i], out[i + 1], out[i + 2], out[i + 3], x, y);
        const bc = cross(out[i + 2], out[i + 3], out[i + 4], out[i + 5], x, y);
        const ca = cross(out[i + 4], out[i + 5], out[i], out[i + 1], x, y);
        const hasNegative = ab < 0 || bc < 0 || ca < 0, hasPositive = ab > 0 || bc > 0 || ca > 0;
        if (!(hasNegative && hasPositive)) return true;
    }
    return false;
}

describe('casterShadow', () => {
    test('writes a fixed run of triangles after the given offset, leaving the rest alone', () => {
        shadowFrom(0, 0, 100, 0);
        expect(end).equal(OFFSET + FLOATS_PER_CASTER_SHADOW);
        expect(out[0]).equal(-1);
        expect(out[end]).equal(-1);
    });

    test('darkens the floor straight behind the body, out to the edge of the light', () => {
        shadowFrom(0, 0, 100, 0);
        expect(isShadowed(140, 0)).equal(true);
        expect(isShadowed(300, 10)).equal(true);
        expect(isShadowed(LIGHT_RADIUS - 1, 0)).equal(true);
    });

    test('widens with distance between the tangent lines, and stays out of them', () => {
        shadowFrom(0, 0, 100, 0);
        expect(isShadowed(400, 70)).equal(true);
        expect(isShadowed(400, 95)).equal(false);
        expect(isShadowed(140, 30)).equal(false);
    });

    test('never covers the body itself, so the caster stays lit', () => {
        shadowFrom(0, 0, 100, 0);
        expect(isShadowed(100, 0)).equal(false);
        expect(isShadowed(115, 0)).equal(false);
        expect(isShadowed(100, 15)).equal(false);
    });

    test('casts nothing towards the light', () => {
        shadowFrom(0, 0, 100, 0);
        expect(isShadowed(50, 0)).equal(false);
        expect(isShadowed(-100, 0)).equal(false);
    });

    test('points away from the light whichever side it is on', () => {
        shadowFrom(200, 300, 200, 200);
        expect(isShadowed(200, 100)).equal(true);
        expect(isShadowed(200, 250)).equal(false);
    });

    test('casts nothing for a light inside the body, like the player\'s own torch', () => {
        shadowFrom(100, 0, 100, 0);
        expect(end).equal(OFFSET);
        shadowFrom(110, 5, 100, 0);
        expect(end).equal(OFFSET);
    });

    test('casts nothing for a body beyond the light\'s reach', () => {
        shadowFrom(0, 0, LIGHT_RADIUS + 30, 0);
        expect(end).equal(OFFSET);
    });

    test('keeps shadows from a light hugging the body to a bounded length', () => {
        shadowFrom(0, 0, 20.5, 0);
        for (let i = OFFSET; i < end; i += 2) {
            expect(Math.hypot(out[i], out[i + 1])).lessThanOrEqual(LIGHT_RADIUS * 4 + 1);
        }
    });
});
