import { CHUNK_SIZE, TILE_COUNT } from './constants';
import {
    FLOATS_PER_LAMP_SPAWN, INTS_PER_DOOR, MAX_DOORS, MAX_ROOMS, MAX_ZOMBIES_PER_ROOM, cornerFloatCount, corners, doorCount, doors,
    generateChunk, lampSpawnFloatCount, lampSpawns, openFloor, openFloorFloatCount, tiles, wallLightSpawnFloatCount, wallLightSpawns, zombieSpawnFloatCount,
    zombieSpawns,
} from './generateChunk';
import { Vector } from '../lib/geometry/Vector';

export const MAX_POINT_FLOATS: i32 = TILE_COUNT * 2;
const MAX_WALL_LIGHT_FLOATS: i32 = 256;

export class ChunkDoor {
    side: i32 = 0;
    start: i32 = 0;
    width: i32 = 0;
}

export function chunkKey(cx: i32, cy: i32): u64 {
    return (<u64><u32>cx << 32) | <u64><u32>cy;
}

export function chunkIndexOf(position: f64): i32 {
    return <i32>Math.floor(position / CHUNK_SIZE);
}

export class Chunk {
    cx: i32 = 0;
    cy: i32 = 0;
    key: u64 = 0;
    slot: i32 = 0;
    listIndex: i32 = 0;
    tiles: StaticArray<u8> = new StaticArray<u8>(TILE_COUNT);
    corners: StaticArray<f32> = new StaticArray<f32>(MAX_POINT_FLOATS);
    cornerFloats: i32 = 0;
    openFloor: StaticArray<f32> = new StaticArray<f32>(MAX_POINT_FLOATS);
    openFloorFloats: i32 = 0;
    zombieSpawns: StaticArray<f32> = new StaticArray<f32>(MAX_ROOMS * MAX_ZOMBIES_PER_ROOM * 2);
    zombieSpawnFloats: i32 = 0;
    lampSpawns: StaticArray<f32> = new StaticArray<f32>(MAX_ROOMS * FLOATS_PER_LAMP_SPAWN);
    lampSpawnFloats: i32 = 0;
    wallLightSpawns: StaticArray<f32> = new StaticArray<f32>(MAX_WALL_LIGHT_FLOATS);
    wallLightSpawnFloats: i32 = 0;
    doors: StaticArray<ChunkDoor> = StaticArray.fromArray<ChunkDoor>([new ChunkDoor(), new ChunkDoor()]);
    doorCount: i32 = 0;
    hasBitmap: bool = false;

    get left(): f64 {
        return <f64>this.cx * CHUNK_SIZE;
    }

    get top(): f64 {
        return <f64>this.cy * CHUNK_SIZE;
    }

    contains(point: Vector): bool {
        return chunkIndexOf(point.x) === this.cx && chunkIndexOf(point.y) === this.cy;
    }

    placeAt(cx: i32, cy: i32): Chunk {
        this.cx = cx;
        this.cy = cy;
        this.key = chunkKey(cx, cy);
        this.cornerFloats = 0;
        this.openFloorFloats = 0;
        this.zombieSpawnFloats = 0;
        this.lampSpawnFloats = 0;
        this.wallLightSpawnFloats = 0;
        this.doorCount = 0;
        this.hasBitmap = false;
        memory.fill(changetype<usize>(this.tiles), 0, TILE_COUNT);
        return this;
    }

    generate(seed: i32, cx: i32, cy: i32): Chunk {
        this.placeAt(cx, cy);
        generateChunk(seed, cx, cy);
        memory.copy(changetype<usize>(this.tiles), changetype<usize>(tiles), TILE_COUNT);
        this.cornerFloats = copyFloats(corners, cornerFloatCount(), this.corners);
        this.openFloorFloats = copyFloats(openFloor, openFloorFloatCount(), this.openFloor);
        this.zombieSpawnFloats = copyFloats(zombieSpawns, zombieSpawnFloatCount(), this.zombieSpawns);
        this.lampSpawnFloats = copyFloats(lampSpawns, lampSpawnFloatCount(), this.lampSpawns);
        this.wallLightSpawnFloats = copyFloats(wallLightSpawns, min(wallLightSpawnFloatCount(), MAX_WALL_LIGHT_FLOATS), this.wallLightSpawns);
        const count = doorCount();
        for (let i = 0; i < count; i++) {
            this.addDoor(unchecked(doors[i * INTS_PER_DOOR]), unchecked(doors[i * INTS_PER_DOOR + 1]), unchecked(doors[i * INTS_PER_DOOR + 2]));
        }
        return this;
    }

    addDoor(side: i32, start: i32, width: i32): void {
        if (this.doorCount === MAX_DOORS) return;
        const door = unchecked(this.doors[this.doorCount++]);
        door.side = side;
        door.start = start;
        door.width = width;
    }

    addCorner(x: f32, y: f32): void {
        unchecked(this.corners[this.cornerFloats++] = x);
        unchecked(this.corners[this.cornerFloats++] = y);
    }

    addOpenFloor(x: f32, y: f32): void {
        unchecked(this.openFloor[this.openFloorFloats++] = x);
        unchecked(this.openFloor[this.openFloorFloats++] = y);
    }
}

function copyFloats(from: StaticArray<f32>, floats: i32, to: StaticArray<f32>): i32 {
    memory.copy(changetype<usize>(to), changetype<usize>(from), <usize>floats << 2);
    return floats;
}
