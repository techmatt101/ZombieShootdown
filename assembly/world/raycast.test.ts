import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { CHUNK_TILES, TILE_SIZE } from './constants';
import { Random } from './random';
import { TileMap } from './TileMap';
import { Vector } from '../lib/geometry/Vector';
import { chunksFromRows, generatedChunks, openRows } from '../testing/worldFixtures';

const SEED: i32 = 77;
const MAX_DISTANCE: f64 = 900;
const WORLD_RADIUS_IN_CHUNKS: i32 = 2;
const RAY_COUNT: i32 = 2000;
const SIX_DECIMAL_PLACES: f64 = 0.0000005;
const OPEN_SPACE_TILES: i32 = 16;

const WALL_AT_COLUMN_FIVE: string[] = [
    '.....#......',
    '.....#......',
    '.....#......',
    '.....#......',
    '.....#......',
    '.....#......',
];

function bruteForceDistance(tileMap: TileMap, ox: f64, oy: f64, dx: f64, dy: f64): f64 {
    let nearest = MAX_DISTANCE;
    const minTile = <i32>Math.floor(Math.min(ox, ox + dx * MAX_DISTANCE) / TILE_SIZE) - 1;
    const maxTile = <i32>Math.floor(Math.max(ox, ox + dx * MAX_DISTANCE) / TILE_SIZE) + 1;
    const minTileY = <i32>Math.floor(Math.min(oy, oy + dy * MAX_DISTANCE) / TILE_SIZE) - 1;
    const maxTileY = <i32>Math.floor(Math.max(oy, oy + dy * MAX_DISTANCE) / TILE_SIZE) + 1;
    for (let ty = minTileY; ty <= maxTileY; ty++) {
        for (let tx = minTile; tx <= maxTile; tx++) {
            if (!tileMap.isSolidTile(tx, ty)) continue;
            const left = <f64>tx * TILE_SIZE, right = left + TILE_SIZE, top = <f64>ty * TILE_SIZE, bottom = top + TILE_SIZE;
            const entryX = dx === 0 ? -Infinity : Math.min((left - ox) / dx, (right - ox) / dx);
            const exitX = dx === 0 ? (ox >= left && ox <= right ? Infinity : -Infinity) : Math.max((left - ox) / dx, (right - ox) / dx);
            const entryY = dy === 0 ? -Infinity : Math.min((top - oy) / dy, (bottom - oy) / dy);
            const exitY = dy === 0 ? (oy >= top && oy <= bottom ? Infinity : -Infinity) : Math.max((top - oy) / dy, (bottom - oy) / dy);
            const entry = Math.max(Math.max(entryX, entryY), 0);
            const exit = Math.min(exitX, exitY);
            if (entry <= exit && entry < nearest) nearest = entry;
        }
    }
    return nearest;
}

describe('raycast', () => {
    test('matches a brute-force tile intersection on random rays', () => {
        const tileMap = new TileMap(generatedChunks(SEED, WORLD_RADIUS_IN_CHUNKS));
        const random = new Random(5);
        const spread = <f64>CHUNK_TILES * TILE_SIZE * 3;
        let checked = 0;
        while (checked < RAY_COUNT) {
            const ox = (random.next() - 0.5) * spread;
            const oy = (random.next() - 0.5) * spread;
            if (tileMap.isSolidAt(ox, oy)) continue;
            const angle = random.next() * Math.PI * 2;
            const dx = Math.cos(angle), dy = Math.sin(angle);
            expect(tileMap.raycast(ox, oy, dx, dy, MAX_DISTANCE)).closeTo(bruteForceDistance(tileMap, ox, oy, dx, dy), SIX_DECIMAL_PLACES);
            checked++;
        }
    });

    test('returns zero when starting inside a solid tile', () => {
        const tileMap = new TileMap(chunksFromRows(['###']));
        expect(tileMap.raycast(10, 10, 1, 0, MAX_DISTANCE)).equal(0);
    });

    test('stops at max distance in open space', () => {
        const tileMap = new TileMap(chunksFromRows(openRows(OPEN_SPACE_TILES)));
        expect(tileMap.raycast(0, 0, 0.6, 0.8, 300)).equal(300);
    });
});

describe('hasLineOfSight', () => {
    test('is blocked by a wall between the points and clear otherwise', () => {
        const tileMap = new TileMap(chunksFromRows(WALL_AT_COLUMN_FIVE));
        expect(tileMap.hasLineOfSight(new Vector(TILE_SIZE, TILE_SIZE), new Vector(TILE_SIZE * 10, TILE_SIZE))).equal(false);
        expect(tileMap.hasLineOfSight(new Vector(TILE_SIZE, TILE_SIZE), new Vector(TILE_SIZE * 4, TILE_SIZE * 3))).equal(true);
    });
});
