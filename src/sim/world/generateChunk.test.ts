import { describe, expect, it } from 'vitest';
import { Random, hashCoords4 } from 'apparatus/contract/math/random';
import { CHUNK_TILES, LAST_TILE, TILE_SIZE, tileIndex } from 'apparatus/contract/world/constants';
import { ROOM_STRIDE } from 'apparatus/contract/world/rooms';
import { TileType } from 'apparatus/contract/world/TileType';
import { FLOATS_PER_LAMP_SPAWN, FLOATS_PER_WALL_LIGHT_SPAWN, FLOATS_PER_ZOMBIE_SPAWN } from '../../contract/world/ZsChunkData';
import type { ZsChunkData } from '../../contract/world/ZsChunkData';
import { generateChunk } from './generateChunk';
import { MAX_ZOMBIES_PER_ROOM } from './zsSpawns';

const TILE_COUNT = CHUNK_TILES * CHUNK_TILES;
const FLOOR_ROTATIONS = 4;
const MAX_ROOMS = 2;
const MAX_DOORS = 2;
const SEEDS = [1, 9, 11, 1234, 4294967295];
const RADIUS = 3;
const AMBIENT_SEED = 8;
const FACINGS = [0, Math.fround(Math.PI / 2), Math.fround(Math.PI), Math.fround(-Math.PI / 2)];

function tileAtWorld(chunk : ZsChunkData, worldX : number, worldY : number) : number {
    const x = Math.floor(worldX / TILE_SIZE) - chunk.cx * CHUNK_TILES;
    const y = Math.floor(worldY / TILE_SIZE) - chunk.cy * CHUNK_TILES;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThanOrEqual(LAST_TILE);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(LAST_TILE);
    return chunk.tiles[tileIndex(x, y)];
}

function isPassable(tile : number) : boolean {
    return tile === TileType.FLOOR || tile === TileType.DOOR;
}

function passableAlongRow(chunk : ZsChunkData, y : number) : boolean[] {
    const passable : boolean[] = [];
    for (let x = 0; x <= LAST_TILE; x++) passable.push(isPassable(chunk.tiles[tileIndex(x, y)]));
    return passable;
}

function passableAlongColumn(chunk : ZsChunkData, x : number) : boolean[] {
    const passable : boolean[] = [];
    for (let y = 0; y <= LAST_TILE; y++) passable.push(isPassable(chunk.tiles[tileIndex(x, y)]));
    return passable;
}

function forEachChunk(visit : (chunk : ZsChunkData, seed : number) => void) : void {
    for (let s = 0; s < SEEDS.length; s++) {
        for (let cy = -RADIUS; cy <= RADIUS; cy++) {
            for (let cx = -RADIUS; cx <= RADIUS; cx++) visit(generateChunk(SEEDS[s], cx, cy), SEEDS[s]);
        }
    }
}

describe('the random numbers the generator rolls', () => {
    it('produce the same stream as the AssemblyScript generator', () => {
        const random = new Random(1);
        expect(random.next()).toBe(0.62707394058816135);
        expect(random.next()).toBe(0.0027357211802154779);
        expect(random.next()).toBe(0.52744703995995224);
    });

    it('roll whole numbers inside an inclusive range', () => {
        const random = new Random(42);
        const rolled = [7, 6, 9, 8, 5];
        for (let i = 0; i < rolled.length; i++) expect(random.int(4, 9)).toBe(rolled[i]);
    });

    it('replay a stream from the same seed', () => {
        const first = new Random(9).next();
        expect(new Random(9).next()).toBe(first);
    });

    it('hash coordinates as the AssemblyScript hash did, including negative and extreme ones', () => {
        expect(hashCoords4(1234, 3, 5, -7)).toBe(2509356761);
        expect(hashCoords4(-1, 0, 2147483647, -2147483648)).toBe(3818763339);
    });
});

describe('generateChunk', () => {
    it('generates the same chunk for the same seed and coordinates', () => {
        const first = generateChunk(1234, 5, -7);
        generateChunk(1234, 100, 200);
        expect(generateChunk(1234, 5, -7)).toEqual(first);
    });

    it('generates different tiles for different seeds', () => {
        expect(generateChunk(2, 5, -7).tiles).not.toEqual(generateChunk(1, 5, -7).tiles);
    });

    it('reads a seed as its low 32 bits', () => {
        expect(generateChunk(4294967295, 2, 3)).toEqual(generateChunk(-1, 2, 3));
    });

    it('only ever generates rock, wall, floor and door tiles, with floor to stand on in the spawn chunk', () => {
        const chunk = generateChunk(77, 0, 0);
        let floors = 0;
        expect(chunk.tiles.length).toBe(TILE_COUNT);
        for (let i = 0; i < TILE_COUNT; i++) {
            expect(chunk.tiles[i]).toBeLessThanOrEqual(TileType.DOOR);
            expect(chunk.floorRotations[i]).toBeLessThan(FLOOR_ROTATIONS);
            if (chunk.tiles[i] === TileType.FLOOR) floors++;
        }
        expect(floors).toBeGreaterThan(0);
        expect(chunk.tiles[tileIndex(0, 0)]).not.toBe(TileType.FLOOR);
    });

    it('gives the spawn chunk open floor to spawn the player on, no zombies, and a way out on every side', () => {
        for (let s = 0; s < SEEDS.length; s++) {
            const chunk = generateChunk(SEEDS[s], 0, 0);
            expect(chunk.openFloor.length).toBeGreaterThan(0);
            expect(chunk.zombieSpawns.length).toBe(0);
            expect(passableAlongRow(chunk, 0)).toContain(true);
            expect(passableAlongRow(chunk, LAST_TILE)).toContain(true);
            expect(passableAlongColumn(chunk, 0)).toContain(true);
            expect(passableAlongColumn(chunk, LAST_TILE)).toContain(true);
        }
    });

    it('fills the chunks an ambient game loads with zombies', () => {
        expect(generateChunk(AMBIENT_SEED, 2, 1).zombieSpawns.length).toBeGreaterThan(0);
    });

    it('lines its openings up with its neighbours\' without seeing them', () => {
        forEachChunk((chunk, seed) => {
            const below = generateChunk(seed, chunk.cx, chunk.cy + 1);
            const right = generateChunk(seed, chunk.cx + 1, chunk.cy);
            expect(passableAlongRow(chunk, LAST_TILE)).toEqual(passableAlongRow(below, 0));
            expect(passableAlongColumn(chunk, LAST_TILE)).toEqual(passableAlongColumn(right, 0));
        });
    });

    it('hangs doors only in its own top and left openings, on door tiles', () => {
        forEachChunk((chunk) => {
            expect(chunk.doors.length).toBeLessThanOrEqual(MAX_DOORS);
            for (let i = 0; i < chunk.doors.length; i++) {
                const door = chunk.doors[i];
                expect(door.isHorizontal ? door.y : door.x).toBe(0);
                for (let t = 0; t < door.width; t++) {
                    const x = door.x + (door.isHorizontal ? t : 0);
                    const y = door.y + (door.isHorizontal ? 0 : t);
                    expect(chunk.tiles[tileIndex(x, y)]).toBe(TileType.DOOR);
                }
            }
        });
    });

    it('records one or two rooms inside the chunk', () => {
        forEachChunk((chunk) => {
            const rooms = chunk.rooms.length / ROOM_STRIDE;
            expect(rooms).toBeGreaterThanOrEqual(1);
            expect(rooms).toBeLessThanOrEqual(MAX_ROOMS);
            for (let at = 0; at < chunk.rooms.length; at += ROOM_STRIDE) {
                expect(chunk.rooms[at]).toBeGreaterThanOrEqual(1);
                expect(chunk.rooms[at + 1]).toBeGreaterThanOrEqual(1);
                expect(chunk.rooms[at] + chunk.rooms[at + 2]).toBeLessThanOrEqual(LAST_TILE);
                expect(chunk.rooms[at + 1] + chunk.rooms[at + 3]).toBeLessThanOrEqual(LAST_TILE);
            }
        });
    });

    it('spawns zombies and lamps on floor, at most a few zombies per room', () => {
        forEachChunk((chunk) => {
            const rooms = chunk.rooms.length / ROOM_STRIDE;
            expect(chunk.zombieSpawns.length).toBeLessThanOrEqual(rooms * MAX_ZOMBIES_PER_ROOM * FLOATS_PER_ZOMBIE_SPAWN);
            for (let i = 0; i < chunk.zombieSpawns.length; i += FLOATS_PER_ZOMBIE_SPAWN) {
                expect(tileAtWorld(chunk, chunk.zombieSpawns[i], chunk.zombieSpawns[i + 1])).toBe(TileType.FLOOR);
            }
            expect(chunk.lampSpawns.length).toBeLessThanOrEqual(rooms * FLOATS_PER_LAMP_SPAWN);
            for (let i = 0; i < chunk.lampSpawns.length; i += FLOATS_PER_LAMP_SPAWN) {
                expect(tileAtWorld(chunk, chunk.lampSpawns[i], chunk.lampSpawns[i + 1])).toBe(TileType.FLOOR);
                expect(chunk.lampSpawns[i + 2]).toBeGreaterThanOrEqual(0);
                expect(chunk.lampSpawns[i + 2]).toBeLessThan(1);
            }
        });
    });

    it('mounts wall lights on room walls, facing into the room', () => {
        forEachChunk((chunk) => {
            for (let i = 0; i < chunk.wallLightSpawns.length; i += FLOATS_PER_WALL_LIGHT_SPAWN) {
                expect(tileAtWorld(chunk, chunk.wallLightSpawns[i], chunk.wallLightSpawns[i + 1])).toBe(TileType.FLOOR);
                expect(FACINGS).toContain(chunk.wallLightSpawns[i + 2]);
            }
        });
    });
});
