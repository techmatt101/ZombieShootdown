import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { FACED, GRAZED, HIDDEN, LightArc, computeVisibilityPolygon, cornerSight } from './visibility';
import { Polygon } from './Polygon';
import { Vector } from '../lib/geometry/Vector';
import { isInsidePolygon } from '../testing/shapes';
import { chunksFromRows, generatedChunks, openRows } from '../testing/worldFixtures';
import { TILE_SIZE } from '../world/constants';
import { TileMap } from '../world/TileMap';

const roomWithPillar: string[] = [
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
const LEFT_OF_PILLAR_X: f64 = 1.5 * TILE_SIZE;
const LEFT_OF_PILLAR_Y: f64 = 4.5 * TILE_SIZE;
const RIM_RAYS: i32 = 24;
const CONE_ORIGIN_FLOATS: i32 = 2;

let pillarMap: TileMap | null = null;

function pillarTileMap(): TileMap {
    if (pillarMap === null) pillarMap = new TileMap(chunksFromRows(roomWithPillar));
    return pillarMap!;
}

function sightOf(vertexX: f64, vertexY: f64): i32 {
    const x = vertexX * TILE_SIZE, y = vertexY * TILE_SIZE;
    return cornerSight(pillarTileMap(), x, y, x - LEFT_OF_PILLAR_X, y - LEFT_OF_PILLAR_Y);
}

function anglesOf(polygon: Polygon, fromFloat: i32, originX: f64, originY: f64): f64[] {
    const angles: f64[] = [];
    const points = polygon.points;
    for (let i = fromFloat; i < polygon.floats; i += 2) {
        angles.push(Math.atan2(<f64>points[i + 1] - originY, <f64>points[i] - originX));
    }
    return angles;
}

function floatsOf(polygon: Polygon): f32[] {
    const floats: f32[] = [];
    for (let i = 0; i < polygon.floats; i++) floats.push(polygon.points[i]);
    return floats;
}

function visibleFrom(tileMap: TileMap, x: f64, y: f64, radius: f64, arc: LightArc | null = null): Polygon {
    return computeVisibilityPolygon(tileMap, x, y, radius, arc, new Polygon());
}

describe('cornerSight', () => {
    test('grazes the near corners of a pillar, where its shadow starts', () => {
        expect(sightOf(4, 4)).equal(GRAZED);
        expect(sightOf(4, 5)).equal(GRAZED);
    });

    test('cannot see the far corners of a pillar past the pillar itself', () => {
        expect(sightOf(5, 4)).equal(HIDDEN);
        expect(sightOf(5, 5)).equal(HIDDEN);
    });

    test('faces the inside corners of the room', () => {
        expect(sightOf(1, 1)).equal(FACED);
        expect(sightOf(10, 8)).equal(FACED);
    });

    test('treats a corner straight along a grid line as grazed, to be safe', () => {
        expect(cornerSight(pillarTileMap(), 4 * TILE_SIZE, 4 * TILE_SIZE, 0, 10)).equal(GRAZED);
    });
});

describe('computeVisibilityPolygon', () => {
    test('casts two rays past grazed corners, one at faced corners, none at hidden ones, plus the rim', () => {
        const tileMap = new TileMap(chunksFromRows(roomWithPillar));
        const polygon = visibleFrom(tileMap, LEFT_OF_PILLAR_X, LEFT_OF_PILLAR_Y, 900);
        const grazedRays = 2 * 2, facedRays = 4;
        expect(polygon.pointCount).equal(grazedRays + facedRays + RIM_RAYS);
    });

    test('casts a sharp shadow behind a pillar', () => {
        const tileMap = new TileMap(chunksFromRows(roomWithPillar));
        const polygon = visibleFrom(tileMap, LEFT_OF_PILLAR_X, LEFT_OF_PILLAR_Y, 900);
        expect(isInsidePolygon(polygon, 300, 130)).equal(true);
        expect(isInsidePolygon(polygon, 300, 150)).equal(false);
        expect(isInsidePolygon(polygon, 300, 228)).equal(false);
        expect(isInsidePolygon(polygon, 300, 248)).equal(true);
        expect(isInsidePolygon(polygon, 380, 189)).equal(false);
    });

    test('casts the same rays however many times it is asked', () => {
        const tileMap = new TileMap(generatedChunks(5, 2));
        const spawn = tileMap.spawnPoint(new Vector());
        const first = floatsOf(visibleFrom(tileMap, spawn.x, spawn.y, 500));
        visibleFrom(tileMap, spawn.x + 300, spawn.y, 600);
        expect(floatsOf(visibleFrom(tileMap, spawn.x, spawn.y, 500))).equal(first);
    });

    test('stops at walls, reaching slightly into the lit surface', () => {
        const rows: string[] = ['#####', '#...#', '#...#', '#...#', '#####'];
        const tileMap = new TileMap(chunksFromRows(rows));
        const origin: f64 = 2.5 * TILE_SIZE;
        const polygon = visibleFrom(tileMap, origin, origin, 900);
        const points = polygon.points;
        for (let i = 0; i < polygon.floats; i += 2) {
            const distanceFromCentre = Math.max(Math.abs(<f64>points[i] - origin), Math.abs(<f64>points[i + 1] - origin));
            expect(distanceFromCentre).greaterThanOrEqual(1.5 * TILE_SIZE - 0.001);
            expect(distanceFromCentre).lessThanOrEqual(1.5 * TILE_SIZE + 16.001);
        }
    });

    test('returns points ordered by angle, all within the light radius', () => {
        const tileMap = new TileMap(generatedChunks(5, 2));
        const spawn = tileMap.spawnPoint(new Vector());
        const radius: f64 = 900;
        const polygon = visibleFrom(tileMap, spawn.x, spawn.y, radius);
        expect(polygon.floats).greaterThan(0);
        const angles = anglesOf(polygon, 0, spawn.x, spawn.y);
        let wraps = 0;
        for (let i = 1; i < angles.length; i++) {
            if (angles[i] < angles[i - 1] - 1e-6) {
                wraps++;
                expect(angles[i - 1] - angles[i]).greaterThan(Math.PI);
            }
        }
        expect(wraps).lessThanOrEqual(1);
        const points = polygon.points;
        for (let i = 0; i < polygon.floats; i += 2) {
            expect(Math.hypot(<f64>points[i] - spawn.x, <f64>points[i + 1] - spawn.y)).lessThanOrEqual(radius + 0.01);
        }
    });

    test('lights a full circle in open space', () => {
        const tileMap = new TileMap(chunksFromRows(openRows(64)));
        const polygon = visibleFrom(tileMap, 1344, 1344, 300);
        const points = polygon.points;
        for (let i = 0; i < polygon.floats; i += 2) {
            expect(Math.hypot(<f64>points[i] - 1344, <f64>points[i + 1] - 1344)).closeTo(300, 0.0005);
        }
    });

    test('limits a cone of light to its arc, starting from the light itself', () => {
        const tileMap = new TileMap(chunksFromRows(roomWithPillar));
        const polygon = visibleFrom(tileMap, LEFT_OF_PILLAR_X, LEFT_OF_PILLAR_Y, 900, new LightArc(0, 0.4));
        expect(<f64>polygon.points[0]).equal(LEFT_OF_PILLAR_X);
        expect(<f64>polygon.points[1]).equal(LEFT_OF_PILLAR_Y);
        const angles = anglesOf(polygon, CONE_ORIGIN_FLOATS, LEFT_OF_PILLAR_X, LEFT_OF_PILLAR_Y);
        for (let i = 0; i < angles.length; i++) {
            expect(Math.abs(angles[i])).lessThanOrEqual(0.4 + 1e-6);
        }
        expect(angles[0]).closeTo(-0.4, 0.000005);
        expect(angles[angles.length - 1]).closeTo(0.4, 0.000005);
        const fullCircle = visibleFrom(tileMap, LEFT_OF_PILLAR_X, LEFT_OF_PILLAR_Y, 900);
        expect(polygon.floats).lessThan(fullCircle.floats);
    });

    test('wraps a cone aimed straight behind across the turn of the circle', () => {
        const tileMap = new TileMap(chunksFromRows(openRows(32)));
        const polygon = visibleFrom(tileMap, 672, 672, 300, new LightArc(Math.PI, 0.3));
        const angles = anglesOf(polygon, CONE_ORIGIN_FLOATS, 672, 672);
        for (let i = 0; i < angles.length; i++) {
            expect(Math.abs(Math.abs(angles[i]) - Math.PI)).lessThanOrEqual(0.3 + 1e-6);
        }
        expect(angles.length).greaterThanOrEqual(2);
    });
});
