import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { CHUNK_SIZE, DOOR, FLOOR, ROCK, TILE_SIZE, tileOf } from './constants';
import { Random } from './random';
import { TileMap } from './TileMap';
import { Vector } from '../lib/geometry/Vector';
import { chunksFromRows, generatedChunks, tileCentre } from '../testing/worldFixtures';

const ROWS: string[] = [
    '#####',
    '#...#',
    '#.D.#',
    '#...#',
    '#####',
];

function centreOf(tileX: f64, tileY: f64): Vector {
    return new Vector(tileCentre(tileX), tileCentre(tileY));
}

describe('TileMap', () => {
    test('reads tiles and treats anything not floor, or not loaded, as solid', () => {
        const tileMap = new TileMap(chunksFromRows(ROWS));
        expect(tileMap.tileAt(1, 1)).equal(FLOOR);
        expect(tileMap.tileAt(2, 2)).equal(DOOR);
        expect(tileMap.isSolidTile(1, 1)).equal(false);
        expect(tileMap.isSolidTile(2, 2)).equal(true);
        expect(tileMap.isSolidTile(0, 0)).equal(true);
        expect(tileMap.tileAt(-40, 900)).equal(ROCK);
        expect(tileMap.isSolidTile(-40, 900)).equal(true);
    });

    test('writes tiles and bumps its version so caches refresh', () => {
        const tileMap = new TileMap(chunksFromRows(ROWS));
        const before = tileMap.version;
        tileMap.setTile(2, 2, FLOOR);
        expect(tileMap.isSolidTile(2, 2)).equal(false);
        expect(tileMap.version).greaterThan(before);
    });

    test('sees across open floor but not through solid tiles', () => {
        const tileMap = new TileMap(chunksFromRows(ROWS));
        expect(tileMap.hasLineOfSight(centreOf(1, 1), centreOf(3, 1))).equal(true);
        expect(tileMap.hasLineOfSight(centreOf(2, 1), centreOf(2, 3))).equal(false);
        expect(tileMap.raycast(tileCentre(1), tileCentre(1), 1, 0, 1000)).closeTo(TILE_SIZE * 2.5, 1e-9);
    });

    test('forgets a chunk once it is unloaded', () => {
        const chunks = chunksFromRows(ROWS);
        const tileMap = new TileMap(chunks);
        expect(tileMap.tileAt(1, 1)).equal(FLOOR);
        chunks.unload(chunks.chunkAt(0, 0)!);
        expect(tileMap.tileAt(1, 1)).equal(ROCK);
    });

    test('finds open floor within a radius, and a random one from it', () => {
        const tileMap = new TileMap(generatedChunks(11, 1));
        const centre = new Vector(CHUNK_SIZE / 2, CHUNK_SIZE / 2);
        const nearby: Vector[] = [];
        const count = tileMap.openFloorNear(centre, 300, nearby);
        expect(count).greaterThan(0);
        for (let i = 0; i < count; i++) {
            expect(nearby[i].distanceTo(centre)).lessThanOrEqual(300);
            expect(tileMap.isSolidTile(tileOf(nearby[i].x), tileOf(nearby[i].y))).equal(false);
        }
        const chosen = new Vector();
        expect(tileMap.randomOpenFloorNear(centre, 300, new Random(1), chosen)).equal(true);
        let isAmongThem = false;
        for (let i = 0; i < count; i++) {
            if (nearby[i].equals(chosen)) isAmongThem = true;
        }
        expect(isAmongThem).equal(true);
        expect(tileMap.randomOpenFloorNear(new Vector(1e7, 1e7), 10, new Random(1), chosen)).equal(false);
    });

    test('spawns the player on open floor in the starting chunk', () => {
        const tileMap = new TileMap(generatedChunks(11, 1));
        const spawn = tileMap.spawnPoint(new Vector());
        expect(spawn.x).greaterThanOrEqual(0);
        expect(spawn.x).lessThan(CHUNK_SIZE);
        expect(tileMap.isSolidTile(tileOf(spawn.x), tileOf(spawn.y))).equal(false);
    });

    test('lists the loaded chunks near a point, so their wall corners can be checked', () => {
        const tileMap = new TileMap(generatedChunks(11, 1));
        const nearby = tileMap.chunksNear(0, 0, 400);
        expect(nearby.length).equal(4);
        let corners = 0;
        for (let i = 0; i < nearby.length; i++) corners += nearby[i].cornerFloats / 2;
        expect(corners).greaterThan(0);
    });
});
