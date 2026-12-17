import { generateChunk } from './generateChunk';

export const NUMBERS_PER_DOOR : i32 = 4;
const DOOR_X : i32 = 0;
const DOOR_Y : i32 = 1;
const DOOR_WIDTH : i32 = 2;
const DOOR_IS_HORIZONTAL : i32 = 3;

export function chunkTiles(seed : number, cx : number, cy : number) : Uint8Array {
    return generateChunk(seed, cx, cy).tiles;
}

export function chunkWallDirections(seed : number, cx : number, cy : number) : Uint8Array {
    return generateChunk(seed, cx, cy).wallDirections;
}

export function chunkFloorRotations(seed : number, cx : number, cy : number) : Uint8Array {
    return generateChunk(seed, cx, cy).floorRotations;
}

export function chunkCorners(seed : number, cx : number, cy : number) : Float32Array {
    return generateChunk(seed, cx, cy).corners;
}

export function chunkOpenFloor(seed : number, cx : number, cy : number) : Float32Array {
    return generateChunk(seed, cx, cy).openFloor;
}

export function chunkRooms(seed : number, cx : number, cy : number) : Uint8Array {
    return generateChunk(seed, cx, cy).rooms;
}

export function chunkZombieSpawns(seed : number, cx : number, cy : number) : Float32Array {
    return generateChunk(seed, cx, cy).zombieSpawns;
}

export function chunkLampSpawns(seed : number, cx : number, cy : number) : Float32Array {
    return generateChunk(seed, cx, cy).lampSpawns;
}

export function chunkWallLightSpawns(seed : number, cx : number, cy : number) : Float32Array {
    return generateChunk(seed, cx, cy).wallLightSpawns;
}

export function chunkDoors(seed : number, cx : number, cy : number) : Float64Array {
    const doors = generateChunk(seed, cx, cy).doors;
    const out = new Float64Array(doors.length * NUMBERS_PER_DOOR);
    for (let i = 0; i < doors.length; i++) {
        const at = i * NUMBERS_PER_DOOR;
        out[at + DOOR_X] = doors[i].x;
        out[at + DOOR_Y] = doors[i].y;
        out[at + DOOR_WIDTH] = doors[i].width;
        out[at + DOOR_IS_HORIZONTAL] = doors[i].isHorizontal ? 1 : 0;
    }
    return out;
}
