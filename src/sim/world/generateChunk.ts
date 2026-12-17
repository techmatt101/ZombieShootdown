import { Random, hashCoords4, seedBits } from 'apparatus/contract/math/random';
import { ChunkOpenings } from 'apparatus/contract/world/chunk';
import { ROOM_STRIDE, Room } from 'apparatus/contract/world/rooms';
import { FloorPlan } from 'apparatus/mapgen/sim/FloorPlan';
import { rasteriseChunk } from 'apparatus/mapgen/sim/rasterise';
import { carveRoom, connectOpenings, placeRoom } from 'apparatus/mapgen/sim/roomPacking';
import { ZsChunkData } from '../../contract/world/ZsChunkData';
import { ToNearestRoomCentre, connectRooms } from './corridors';
import { ZsChunkFloor } from './ZsChunkFloor';
import { ownedDoors, zsOpenings } from './zsOpenings';
import { lampSpawnsIn, wallLightSpawnsIn, zombieSpawnsIn } from './zsSpawns';

const CHUNK_SALT : i32 = 3;
const MIN_ROOM_SIZE : number = 4;
const MAX_ROOM_SIZE : number = 9;
const SECOND_ROOM_CHANCE : number = 0.6;
const ROOM_CORRIDOR_WIDTH : number = 2;
const VERTICAL_FIRST_CHANCE : number = 0.5;
const AS_WIDE_AS_EACH_OPENING : number = 0;
const ROOM_X : i32 = 0;
const ROOM_Y : i32 = 1;
const ROOM_WIDTH : i32 = 2;
const ROOM_HEIGHT : i32 = 3;

function placeRooms(random : Random) : Room[] {
    const rooms : Room[] = [placeRoom(random, MIN_ROOM_SIZE, MAX_ROOM_SIZE)];
    if (random.next() < SECOND_ROOM_CHANCE) {
        rooms.push(placeRoom(random, MIN_ROOM_SIZE, MAX_ROOM_SIZE));
    }
    return rooms;
}

function layOutFloor(plan : FloorPlan, openings : ChunkOpenings, random : Random) : Room[] {
    const rooms = placeRooms(random);
    for (let i = 0; i < rooms.length; i++) {
        carveRoom(plan, rooms[i]);
    }
    if (rooms.length > 1) {
        connectRooms(plan, rooms[0], rooms[1], ROOM_CORRIDOR_WIDTH, random.next() < VERTICAL_FIRST_CHANCE);
    }
    connectOpenings(plan, openings, AS_WIDE_AS_EACH_OPENING, new ToNearestRoomCentre(rooms));
    return rooms;
}

function roomRecords(rooms : Room[]) : Uint8Array {
    const records = new Uint8Array(rooms.length * ROOM_STRIDE);
    for (let i = 0; i < rooms.length; i++) {
        const at = i * ROOM_STRIDE;
        records[at + ROOM_X] = u32(rooms[i].x);
        records[at + ROOM_Y] = u32(rooms[i].y);
        records[at + ROOM_WIDTH] = u32(rooms[i].width);
        records[at + ROOM_HEIGHT] = u32(rooms[i].height);
    }
    return records;
}

export function generateChunk(seed : number, cx : number, cy : number) : ZsChunkData {
    const seedOf = seedBits(seed);
    const random = new Random(hashCoords4(seedOf, CHUNK_SALT, i32(cx), i32(cy)));
    const placed = zsOpenings(seedOf, cx, cy);
    const plan = new FloorPlan(placed.openings);
    const rooms = layOutFloor(plan, placed.openings, random);
    const doors = ownedDoors(placed);
    const rasterised = rasteriseChunk(cx, cy, new ZsChunkFloor(plan, doors, random));

    const chunk = new ZsChunkData();
    chunk.cx = cx;
    chunk.cy = cy;
    chunk.tiles = rasterised.tiles;
    chunk.wallDirections = rasterised.wallDirections;
    chunk.floorRotations = rasterised.floorRotations;
    chunk.corners = rasterised.corners;
    chunk.openFloor = rasterised.openFloor;
    chunk.rooms = roomRecords(rooms);
    chunk.doors = doors;
    chunk.zombieSpawns = zombieSpawnsIn(plan, rooms, random, cx, cy);
    chunk.lampSpawns = lampSpawnsIn(plan, rooms, seedOf, cx, cy);
    chunk.wallLightSpawns = wallLightSpawnsIn(plan, rooms, seedOf, cx, cy);
    return chunk;
}
