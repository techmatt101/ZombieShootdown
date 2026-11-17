import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { setTile } from '../world/tileMap';
import { FLOOR } from '../world/constants';
import { slotAt } from '../world/chunks';
import { claimLightSlot, clearLightField, lightFieldVersion, polygonFloatCounts, polygons, refreshLitArea } from './lightField';
import { clearMapMemory, memoryOf, rememberedChunkCount } from './mapMemory';
import { fanFloatCount, fanTriangles } from './fanTriangles';
import { loadGenerated } from '../testing/worlds';
import { polygonOf } from '../testing/shapes';

function freshField(): i32 {
    loadGenerated(3, 1);
    clearLightField();
    clearMapMemory();
    return claimLightSlot();
}

describe('LightField', () => {
    test('recomputes a light only when it moves, turns, changes size or the tiles change', () => {
        const slot = freshField();
        expect(refreshLitArea(slot, 300, 300, 400, false, 0, 0, false)).equal(true);
        expect(refreshLitArea(slot, 300.3, 300, 400, false, 0, 0, false)).equal(false);
        expect(refreshLitArea(slot, 302, 300, 400, false, 0, 0, false)).equal(true);
        expect(refreshLitArea(slot, 302, 300, 500, false, 0, 0, false)).equal(true);
        setTile(5, 5, FLOOR);
        expect(refreshLitArea(slot, 302, 300, 500, false, 0, 0, false)).equal(true);
        expect(refreshLitArea(slot, 302, 300, 500, false, 0, 0, false)).equal(false);
    });

    test('recomputes a cone when it is aimed somewhere else, but ignores the aim of a round light', () => {
        const slot = freshField();
        refreshLitArea(slot, 300, 300, 400, true, 0, 0.5, false);
        expect(refreshLitArea(slot, 300, 300, 400, true, 0.005, 0.5, false)).equal(false);
        expect(refreshLitArea(slot, 300, 300, 400, true, 0.2, 0.5, false)).equal(true);
        const round = claimLightSlot();
        refreshLitArea(round, 300, 300, 400, false, 0, 0, false);
        expect(refreshLitArea(round, 300, 300, 400, false, 2, 0, false)).equal(false);
    });

    test('changes version only when a lit area is recomputed', () => {
        const slot = freshField();
        refreshLitArea(slot, 300, 300, 400, false, 0, 0, false);
        const version = lightFieldVersion();
        refreshLitArea(slot, 300, 300, 400, false, 0, 0, false);
        expect(lightFieldVersion()).equal(version);
        refreshLitArea(slot, 360, 300, 400, false, 0, 0, false);
        expect(lightFieldVersion()).equal(version + 1);
    });

    test('keeps each light its own polygon', () => {
        const first = freshField();
        const second = claimLightSlot();
        refreshLitArea(first, 300, 300, 400, false, 0, 0, false);
        refreshLitArea(second, 300, 300, 200, false, 0, 0, false);
        expect(polygonFloatCounts[first]).greaterThan(0);
        expect(polygonFloatCounts[second]).greaterThan(0);
        expect(polygons[first] === polygons[second]).equal(false);
    });

    test('reveals the remembered map only with what the player sees', () => {
        const slot = freshField();
        refreshLitArea(slot, 300, 300, 400, false, 0, 0, false);
        expect(rememberedChunkCount()).equal(0);
        refreshLitArea(slot, 360, 300, 400, false, 0, 0, true);
        expect(memoryOf(slotAt(0, 0)) !== null).equal(true);
    });
});

describe('fanTriangles', () => {
    test('needs one triangle from the origin to every edge of the polygon', () => {
        expect(fanFloatCount(8)).equal(4 * 3 * 2);
    });

    test('fans out from the origin, closing the last edge back to the first point', () => {
        const points = polygonOf([10, 0, 0, 10, -10, 0]);
        const out = new StaticArray<f32>(20);
        expect(fanTriangles(1, 2, points, points.length, out, 1)).equal(1 + 18);
        expect(out[1]).equal(1);
        expect(out[2]).equal(2);
        expect(out[3]).equal(10);
        expect(out[5]).equal(0);
        expect(out[13]).equal(1);
        expect(out[15]).equal(-10);
        expect(out[17]).equal(10);
        expect(out[18]).equal(0);
    });
});
