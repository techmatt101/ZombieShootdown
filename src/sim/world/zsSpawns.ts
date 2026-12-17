import { Random, hashCoords4 } from 'apparatus/contract/math/random';
import { TilePoint } from 'apparatus/contract/world/chunk';
import { CHUNK_TILES, TILE_SIZE, tileIndex } from 'apparatus/contract/world/constants';
import { Room } from 'apparatus/contract/world/rooms';
import { FloorPlan } from 'apparatus/mapgen/sim/FloorPlan';
import { openTilesInRoom } from 'apparatus/mapgen/sim/topology';
import { float32sOf } from './float32s';

const MIN_ZOMBIES_PER_ROOM : number = 2;
export const MAX_ZOMBIES_PER_ROOM : number = 5;
const LAMP_SALT : i32 = 4;
const LAMP_CHANCE_PER_ROOM : number = 0.7;
const WALL_LIGHT_SALT : i32 = 5;
const WALL_LIT_ROOM_CHANCE : number = 0.55;
const WALL_LIGHT_SPACING : i32 = 2;
const WALL_LIGHT_INSET : number = 5;
const HALF_TILE : number = 0.5;
const REACH_TO_WALL : number = TILE_SIZE * HALF_TILE - WALL_LIGHT_INSET;
const FACING_RIGHT : number = 0;
const FACING_DOWN : number = Math.PI / 2;
const FACING_LEFT : number = Math.PI;
const FACING_UP : number = -Math.PI / 2;
const MOUNT_SIDES : i32 = 4;
const TOP_WALL : i32 = 0;
const BOTTOM_WALL : i32 = 1;
const LEFT_WALL : i32 = 2;
const RIGHT_WALL : i32 = 3;
const TOWARDS_START : number = -1;
const TOWARDS_END : number = 1;
const ALONG : number = 0;

export function tileCentre(tile : number) : number {
    return (tile + HALF_TILE) * TILE_SIZE;
}

export function isSpawnChunk(cx : number, cy : number) : boolean {
    return cx === 0 && cy === 0;
}

export function zombieSpawnsIn(plan : FloorPlan, rooms : Room[], random : Random, cx : number, cy : number) : Float32Array {
    const spawns : number[] = [];
    if (isSpawnChunk(cx, cy)) return float32sOf(spawns);
    const originX = cx * CHUNK_TILES;
    const originY = cy * CHUNK_TILES;
    for (let room = 0; room < rooms.length; room++) {
        const openTiles = openTilesInRoom(plan, rooms[room]);
        const zombieCount = Math.min(random.int(MIN_ZOMBIES_PER_ROOM, MAX_ZOMBIES_PER_ROOM), openTiles.length);
        for (let i : i32 = 0; i < zombieCount; i++) {
            const pick = i32(random.int(i, openTiles.length - 1));
            const picked : TilePoint = openTiles[pick];
            openTiles[pick] = openTiles[i];
            openTiles[i] = picked;
            spawns.push(tileCentre(originX + picked.x));
            spawns.push(tileCentre(originY + picked.y));
        }
    }
    return float32sOf(spawns);
}

export function lampSpawnsIn(plan : FloorPlan, rooms : Room[], seed : i32, cx : number, cy : number) : Float32Array {
    const random = new Random(hashCoords4(seed, LAMP_SALT, i32(cx), i32(cy)));
    const spawns : number[] = [];
    for (let room = 0; room < rooms.length; room++) {
        if (random.next() >= LAMP_CHANCE_PER_ROOM) continue;
        const openTiles = openTilesInRoom(plan, rooms[room]);
        if (openTiles.length === 0) continue;
        const picked = openTiles[i32(random.int(0, openTiles.length - 1))];
        spawns.push(tileCentre(cx * CHUNK_TILES + picked.x));
        spawns.push(tileCentre(cy * CHUNK_TILES + picked.y));
        spawns.push(random.next());
    }
    return float32sOf(spawns);
}

class WallLightMounts {
    spawns : number[] = [];
    private plan : FloorPlan;
    private mounted : Uint8Array;
    private originX : number;
    private originY : number;
    private tintRoll : number = 0;

    constructor(plan : FloorPlan, cx : number, cy : number) {
        this.plan = plan;
        this.mounted = new Uint8Array(CHUNK_TILES * CHUNK_TILES * MOUNT_SIDES);
        this.originX = cx * CHUNK_TILES;
        this.originY = cy * CHUNK_TILES;
    }

    tintedBy(tintRoll : number) : void {
        this.tintRoll = tintRoll;
    }

    mount(x : number, y : number, wallX : number, wallY : number, facing : number, side : i32) : void {
        const mountKey = tileIndex(x, y) * MOUNT_SIDES + side;
        if (this.plan.isFloor(x + wallX, y + wallY) || this.mounted[mountKey] === 1) return;
        this.mounted[mountKey] = 1;
        this.spawns.push((this.originX + x + HALF_TILE) * TILE_SIZE + wallX * REACH_TO_WALL);
        this.spawns.push((this.originY + y + HALF_TILE) * TILE_SIZE + wallY * REACH_TO_WALL);
        this.spawns.push(facing);
        this.spawns.push(this.tintRoll);
    }
}

function mountAround(mounts : WallLightMounts, room : Room, offset : i32) : void {
    const left = i32(room.x);
    const top = i32(room.y);
    const right = i32(room.x + room.width - 1);
    const bottom = i32(room.y + room.height - 1);
    for (let x : i32 = left + 1; x < right; x++) {
        if ((x - left + offset) % WALL_LIGHT_SPACING !== 0) continue;
        mounts.mount(x, top, ALONG, TOWARDS_START, FACING_DOWN, TOP_WALL);
        mounts.mount(x, bottom, ALONG, TOWARDS_END, FACING_UP, BOTTOM_WALL);
    }
    for (let y : i32 = top + 1; y < bottom; y++) {
        if ((y - top + offset) % WALL_LIGHT_SPACING !== 0) continue;
        mounts.mount(left, y, TOWARDS_START, ALONG, FACING_RIGHT, LEFT_WALL);
        mounts.mount(right, y, TOWARDS_END, ALONG, FACING_LEFT, RIGHT_WALL);
    }
}

export function wallLightSpawnsIn(plan : FloorPlan, rooms : Room[], seed : i32, cx : number, cy : number) : Float32Array {
    const random = new Random(hashCoords4(seed, WALL_LIGHT_SALT, i32(cx), i32(cy)));
    const mounts = new WallLightMounts(plan, cx, cy);
    for (let room = 0; room < rooms.length; room++) {
        if (random.next() >= WALL_LIT_ROOM_CHANCE) continue;
        mounts.tintedBy(random.next());
        const offset = i32(random.int(0, WALL_LIGHT_SPACING - 1));
        mountAround(mounts, rooms[room], offset);
    }
    return float32sOf(mounts.spawns);
}
