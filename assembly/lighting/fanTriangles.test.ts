import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { fanFloatCount, fanTriangles } from './fanTriangles';
import { Polygon } from './Polygon';

const FLOATS_PER_VERTEX: i32 = 2;
const OFFSET: i32 = 2;

const square = Polygon.of([-1, -1, 1, -1, 1, 1, -1, 1]);

describe('fanTriangles', () => {
    test('needs one triangle from the origin to every edge of the polygon', () => {
        expect(fanFloatCount(square.floats) / FLOATS_PER_VERTEX).equal(12);
    });

    test('fans out from the origin, closing the last edge back to the first point', () => {
        const out = new StaticArray<f32>(30);
        const end = fanTriangles(0, 0, square.points, square.floats, out, OFFSET);
        expect(end).equal(26);
        const written: f32[] = [];
        for (let i = OFFSET; i < end; i++) written.push(out[i]);
        expect(written).equal([
            0, 0, -1, -1, 1, -1,
            0, 0, 1, -1, 1, 1,
            0, 0, 1, 1, -1, 1,
            0, 0, -1, 1, -1, -1,
        ]);
    });
});
