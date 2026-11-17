import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { TILE_SIZE } from '../world/constants';
import { pickSpawnPoint, pickedX, pickedY } from '../world/openFloor';
import { FACED, GRAZED, HIDDEN, computeVisibilityPolygon, cornerSight, polygon } from './visibility';
import { loadGenerated, loadRows } from '../testing/worlds';
import { isInsidePolygon, openRows } from '../testing/shapes';

const ROOM_WITH_PILLAR: string[] = [
    '###########',
    '#.........#',
    '#.........#',
    '#.........#',
    '#...#.....#',
    '#.........#',
    '#.........#',
    '#.........#',
    '###########',
];
const PILLAR_LEFT_X: f64 = 1.5 * TILE_SIZE;
const PILLAR_LEFT_Y: f64 = 4.5 * TILE_SIZE;
const RIM_RAYS: i32 = 24;

function sightOf(vertexX: i32, vertexY: i32): i32 {
    const x = <f64>vertexX * TILE_SIZE, y = <f64>vertexY * TILE_SIZE;
    return cornerSight(x, y, x - PILLAR_LEFT_X, y - PILLAR_LEFT_Y);
}

function angleOfPoint(index: i32, originX: f64, originY: f64): f64 {
    return Math.atan2(<f64>polygon[index + 1] - originY, <f64>polygon[index] - originX);
}

describe('cornerSight', () => {
    test('grazes the near corners of a pillar, where its shadow starts', () => {
        loadRows(ROOM_WITH_PILLAR);
        expect(sightOf(4, 4)).equal(GRAZED);
        expect(sightOf(4, 5)).equal(GRAZED);
    });

    test('cannot see the far corners of a pillar past the pillar itself', () => {
        loadRows(ROOM_WITH_PILLAR);
        expect(sightOf(5, 4)).equal(HIDDEN);
        expect(sightOf(5, 5)).equal(HIDDEN);
    });

    test('faces the inside corners of the room', () => {
        loadRows(ROOM_WITH_PILLAR);
        expect(sightOf(1, 1)).equal(FACED);
        expect(sightOf(10, 8)).equal(FACED);
    });

    test('treats a corner straight along a grid line as grazed, to be safe', () => {
        loadRows(ROOM_WITH_PILLAR);
        expect(cornerSight(4 * TILE_SIZE, 4 * TILE_SIZE, 0, 10)).equal(GRAZED);
    });
});

describe('computeVisibilityPolygon', () => {
    test('casts two rays past grazed corners, one at faced corners, none at hidden ones, plus the rim', () => {
        loadRows(ROOM_WITH_PILLAR);
        const floats = computeVisibilityPolygon(PILLAR_LEFT_X, PILLAR_LEFT_Y, 900, false, 0, 0);
        expect(floats / 2).equal(2 * 2 + 4 + RIM_RAYS);
    });

    test('casts a sharp shadow behind a pillar', () => {
        loadRows(ROOM_WITH_PILLAR);
        const floats = computeVisibilityPolygon(PILLAR_LEFT_X, PILLAR_LEFT_Y, 900, false, 0, 0);
        expect(isInsidePolygon(polygon, floats, 300, 130)).equal(true);
        expect(isInsidePolygon(polygon, floats, 300, 150)).equal(false);
        expect(isInsidePolygon(polygon, floats, 300, 228)).equal(false);
        expect(isInsidePolygon(polygon, floats, 300, 248)).equal(true);
        expect(isInsidePolygon(polygon, floats, 380, 189)).equal(false);
    });

    test('casts the same rays however many times it is asked', () => {
        loadGenerated(5, 2);
        pickSpawnPoint();
        const x = pickedX, y = pickedY;
        const floats = computeVisibilityPolygon(x, y, 500, false, 0, 0);
        const first = new StaticArray<f32>(floats);
        for (let i = 0; i < floats; i++) first[i] = polygon[i];
        computeVisibilityPolygon(x + 300, y, 600, false, 0, 0);
        expect(computeVisibilityPolygon(x, y, 500, false, 0, 0)).equal(floats);
        for (let i = 0; i < floats; i++) {
            expect(polygon[i]).equal(first[i]);
        }
    });

    test('stops at walls, reaching slightly into the lit surface', () => {
        loadRows(['#####', '#...#', '#...#', '#...#', '#####']);
        const origin = 2.5 * TILE_SIZE;
        const floats = computeVisibilityPolygon(origin, origin, 900, false, 0, 0);
        for (let i = 0; i < floats; i += 2) {
            const distanceFromCentre = Math.max(Math.abs(<f64>polygon[i] - origin), Math.abs(<f64>polygon[i + 1] - origin));
            expect(distanceFromCentre).greaterThanOrEqual(1.5 * TILE_SIZE - 0.001);
            expect(distanceFromCentre).lessThanOrEqual(1.5 * TILE_SIZE + 16.001);
        }
    });

    test('returns points ordered by angle, all within the light radius', () => {
        loadGenerated(5, 2);
        pickSpawnPoint();
        const x = pickedX, y = pickedY;
        const floats = computeVisibilityPolygon(x, y, 900, false, 0, 0);
        expect(floats).greaterThan(0);
        let wraps = 0;
        for (let i = 2; i < floats; i += 2) {
            const previous = angleOfPoint(i - 2, x, y), current = angleOfPoint(i, x, y);
            if (current < previous - 1e-6) {
                wraps++;
                expect(previous - current).greaterThan(Math.PI);
            }
        }
        expect(wraps).lessThanOrEqual(1);
        for (let i = 0; i < floats; i += 2) {
            expect(Math.hypot(<f64>polygon[i] - x, <f64>polygon[i + 1] - y)).lessThanOrEqual(900.01);
        }
    });

    test('lights a full circle in open space', () => {
        loadRows(openRows(64));
        const floats = computeVisibilityPolygon(1344, 1344, 300, false, 0, 0);
        for (let i = 0; i < floats; i += 2) {
            expect(Math.hypot(<f64>polygon[i] - 1344, <f64>polygon[i + 1] - 1344)).closeTo(300, 1e-3);
        }
    });

    test('limits a cone of light to its arc, starting from the light itself', () => {
        loadRows(ROOM_WITH_PILLAR);
        const fullCircle = computeVisibilityPolygon(PILLAR_LEFT_X, PILLAR_LEFT_Y, 900, false, 0, 0);
        const floats = computeVisibilityPolygon(PILLAR_LEFT_X, PILLAR_LEFT_Y, 900, true, 0, 0.4);
        expect(<f64>polygon[0]).equal(PILLAR_LEFT_X);
        expect(<f64>polygon[1]).equal(PILLAR_LEFT_Y);
        for (let i = 2; i < floats; i += 2) {
            expect(Math.abs(angleOfPoint(i, PILLAR_LEFT_X, PILLAR_LEFT_Y))).lessThanOrEqual(0.4 + 1e-6);
        }
        expect(angleOfPoint(2, PILLAR_LEFT_X, PILLAR_LEFT_Y)).closeTo(-0.4, 1e-5);
        expect(angleOfPoint(floats - 2, PILLAR_LEFT_X, PILLAR_LEFT_Y)).closeTo(0.4, 1e-5);
        expect(floats).lessThan(fullCircle);
    });

    test('wraps a cone aimed straight behind across the turn of the circle', () => {
        loadRows(openRows(32));
        const floats = computeVisibilityPolygon(672, 672, 300, true, Math.PI, 0.3);
        for (let i = 2; i < floats; i += 2) {
            expect(Math.abs(Math.abs(angleOfPoint(i, 672, 672)) - Math.PI)).lessThanOrEqual(0.3 + 1e-6);
        }
        expect(floats / 2 - 1).greaterThanOrEqual(2);
    });
});
