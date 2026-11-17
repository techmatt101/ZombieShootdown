import { CHUNK_TILES, LAST_TILE, TILE_SIZE } from './constants';
import { DoorSide, type ChunkData, type ChunkDoor } from './generateChunk';
import { TileType } from './TileType';
import { Direction } from './Direction';

const TILE_COUNT = CHUNK_TILES * CHUNK_TILES;

const OPENING_CHANCE = 0.75;
const DOOR_CHANCE = 0.6;
const EDGE_MARGIN = 3;
const HORIZONTAL_EDGE = 1;
const VERTICAL_EDGE = 2;
const CHUNK_SALT = 3;
const INNER_MIN = 1;
const INNER_MAX = LAST_TILE - 1;
const MIN_ROOM_SIZE = 4;
const MAX_ROOM_SIZE = 9;
const SECOND_ROOM_CHANCE = 0.6;
const ROOM_CORRIDOR_WIDTH = 2;
const MIN_ZOMBIES_PER_ROOM = 2;
const MAX_ZOMBIES_PER_ROOM = 5;
const LAMP_SALT = 4;
const LAMP_CHANCE_PER_ROOM = 0.7;
const FLOATS_PER_LAMP_SPAWN = 3;
const WALL_LIGHT_SALT = 5;
const WALL_LIT_ROOM_CHANCE = 0.55;
const WALL_LIGHT_SPACING = 2;
const WALL_LIGHT_INSET = 5;
const REACH_TO_WALL = TILE_SIZE / 2 - WALL_LIGHT_INSET;
const FLOATS_PER_WALL_LIGHT_SPAWN = 4;
const MAX_WALL_LIGHTS = 64;
const FACING_RIGHT = 0;
const FACING_DOWN = Math.PI / 2;
const FACING_LEFT = Math.PI;
const FACING_UP = -Math.PI / 2;
const SIDES = 4;

const TOP = 0;
const BOTTOM = 1;
const LEFT = 2;
const RIGHT = 3;

const MAX_ROOMS = 2;
const MAX_ROOM_TILES = MAX_ROOM_SIZE * MAX_ROOM_SIZE;

class Random {
    #state = 0;

    seed(value : number) {
        this.#state = value >>> 0;
    }

    next() {
        const state = Math.imul(this.#state + 0x6d2b79f5, 1);
        this.#state = state;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    }

    int(min : number, max : number) {
        return Math.floor(this.next() * (max - min + 1)) + min;
    }
}

function mixHash(hash : number, value : number) {
    const mixed = Math.imul(hash ^ value, 0x9e3779b1);
    return mixed ^ (mixed >>> 15);
}

function hashChunk(seed : number, salt : number, cx : number, cy : number) {
    let hash = 0x811c9dc5;
    hash = mixHash(hash, seed);
    hash = mixHash(hash, salt);
    hash = mixHash(hash, cx);
    hash = mixHash(hash, cy);
    hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
    return (hash ^ (hash >>> 16)) >>> 0;
}

const chunkRandom = new Random();
const edgeRandom = new Random();
const spawnRandom = new Random();

const openingExists = new Uint8Array(SIDES);
const openingStart = new Int32Array(SIDES);
const openingWidth = new Int32Array(SIDES);
const openingHasDoor = new Uint8Array(SIDES);

const floor = new Uint8Array(TILE_COUNT);
const mounted = new Uint8Array(TILE_COUNT * SIDES);

const roomX = new Int32Array(MAX_ROOMS);
const roomY = new Int32Array(MAX_ROOMS);
const roomWidth = new Int32Array(MAX_ROOMS);
const roomHeight = new Int32Array(MAX_ROOMS);
let roomCount = 0;

const openTileX = new Int32Array(MAX_ROOM_TILES);
const openTileY = new Int32Array(MAX_ROOM_TILES);
let openTileCount = 0;

const doorSide = new Int32Array(MAX_ROOMS);
const doorStart = new Int32Array(MAX_ROOMS);
const doorWidth = new Int32Array(MAX_ROOMS);
let doorCount = 0;

const tiles = new Uint8Array(TILE_COUNT);
const wallDirections = new Uint8Array(TILE_COUNT);
const floorRotations = new Uint8Array(TILE_COUNT);
const corners = new Float32Array(TILE_COUNT * 2);
const openFloor = new Float32Array(TILE_COUNT * 2);
const zombieSpawns = new Float32Array(MAX_ROOMS * MAX_ZOMBIES_PER_ROOM * 2);
const lampSpawns = new Float32Array(MAX_ROOMS * FLOATS_PER_LAMP_SPAWN);
const wallLightSpawns = new Float32Array(MAX_WALL_LIGHTS * FLOATS_PER_WALL_LIGHT_SPAWN);
let cornerFloats = 0;
let openFloorFloats = 0;
let zombieSpawnFloats = 0;
let lampSpawnFloats = 0;
let wallLightSpawnFloats = 0;

function tileIndex(x : number, y : number) {
    return x + y * CHUNK_TILES;
}

function tileCentre(tile : number) {
    return (tile + 0.5) * TILE_SIZE;
}

function isSpawnChunkEdge(orientation : number, cx : number, cy : number) {
    return orientation === HORIZONTAL_EDGE
        ? cx === 0 && (cy === 0 || cy === 1)
        : cy === 0 && (cx === 0 || cx === 1);
}

function placeEdgeOpening(side : number, seed : number, orientation : number, cx : number, cy : number) {
    edgeRandom.seed(hashChunk(seed, orientation, cx, cy));
    const isOpen = edgeRandom.next() < OPENING_CHANCE;
    if (!isOpen && !isSpawnChunkEdge(orientation, cx, cy)) {
        openingExists[side] = 0;
        return;
    }
    const width = edgeRandom.int(2, 3);
    openingExists[side] = 1;
    openingWidth[side] = width;
    openingStart[side] = edgeRandom.int(EDGE_MARGIN, CHUNK_TILES - EDGE_MARGIN - width);
    openingHasDoor[side] = edgeRandom.next() < DOOR_CHANCE ? 1 : 0;
}

function placeChunkOpenings(seed : number, cx : number, cy : number) {
    placeEdgeOpening(TOP, seed, HORIZONTAL_EDGE, cx, cy);
    placeEdgeOpening(BOTTOM, seed, HORIZONTAL_EDGE, cx, cy + 1);
    placeEdgeOpening(LEFT, seed, VERTICAL_EDGE, cx, cy);
    placeEdgeOpening(RIGHT, seed, VERTICAL_EDGE, cx + 1, cy);
}

function covers(side : number, position : number) {
    if (openingExists[side] === 0) return false;
    const start = openingStart[side];
    return position >= start && position < start + openingWidth[side];
}

function clampInner(value : number) {
    return Math.min(Math.max(value, INNER_MIN), INNER_MAX);
}

function carveInterior(x0 : number, y0 : number, x1 : number, y1 : number) {
    const left = clampInner(Math.min(x0, x1));
    const right = clampInner(Math.max(x0, x1));
    const top = clampInner(Math.min(y0, y1));
    const bottom = clampInner(Math.max(y0, y1));
    for (let y = top; y <= bottom; y++) {
        for (let x = left; x <= right; x++) {
            floor[tileIndex(x, y)] = 1;
        }
    }
}

function carveCorridor(fromX : number, fromY : number, toX : number, toY : number, width : number, verticalFirst : boolean) {
    const cornerX = verticalFirst ? fromX : toX;
    const cornerY = verticalFirst ? toY : fromY;
    carveInterior(fromX, fromY, cornerX + width - 1, cornerY + width - 1);
    carveInterior(cornerX, cornerY, toX + width - 1, toY + width - 1);
}

function carveBorderOpening(side : number, isHorizontalEdge : boolean, borderIndex : number) {
    const start = openingStart[side];
    const end = start + openingWidth[side];
    for (let i = start; i < end; i++) {
        floor[isHorizontalEdge ? tileIndex(i, borderIndex) : tileIndex(borderIndex, i)] = 1;
    }
}

function isFloor(x : number, y : number) {
    const insideX = x >= 0 && x <= LAST_TILE;
    const insideY = y >= 0 && y <= LAST_TILE;
    if (insideX && insideY) {
        return floor[tileIndex(x, y)] === 1;
    }
    if (y < 0) return insideX && covers(TOP, x);
    if (y > LAST_TILE) return insideX && covers(BOTTOM, x);
    if (x < 0) return covers(LEFT, y);
    return covers(RIGHT, y);
}

function placeRoom() {
    const width = chunkRandom.int(MIN_ROOM_SIZE, MAX_ROOM_SIZE);
    const height = chunkRandom.int(MIN_ROOM_SIZE, MAX_ROOM_SIZE);
    roomX[roomCount] = chunkRandom.int(INNER_MIN, INNER_MAX - width + 1);
    roomY[roomCount] = chunkRandom.int(INNER_MIN, INNER_MAX - height + 1);
    roomWidth[roomCount] = width;
    roomHeight[roomCount] = height;
    roomCount++;
}

function roomCentreX(room : number, corridorWidth : number) {
    return roomX[room] + Math.floor((roomWidth[room] - corridorWidth) / 2);
}

function roomCentreY(room : number, corridorWidth : number) {
    return roomY[room] + Math.floor((roomHeight[room] - corridorWidth) / 2);
}

function distanceToRoom(room : number, x : number, y : number) {
    return Math.hypot(roomX[room] + roomWidth[room] / 2 - x, roomY[room] + roomHeight[room] / 2 - y);
}

function nearestRoom(x : number, y : number) {
    let nearest = 0;
    for (let i = 1; i < roomCount; i++) {
        if (distanceToRoom(i, x, y) < distanceToRoom(nearest, x, y)) {
            nearest = i;
        }
    }
    return nearest;
}

function connectOpening(side : number, isHorizontalEdge : boolean, borderIndex : number, firstInnerIndex : number) {
    if (openingExists[side] === 0) return;
    carveBorderOpening(side, isHorizontalEdge, borderIndex);
    const start = openingStart[side];
    const width = openingWidth[side];
    const startX = isHorizontalEdge ? start : firstInnerIndex;
    const startY = isHorizontalEdge ? firstInnerIndex : start;
    const target = nearestRoom(startX, startY);
    carveCorridor(startX, startY, roomCentreX(target, width), roomCentreY(target, width), width, isHorizontalEdge);
}

function layOutFloor() {
    floor.fill(0);
    roomCount = 0;
    placeRoom();
    if (chunkRandom.next() < SECOND_ROOM_CHANCE) {
        placeRoom();
    }
    for (let i = 0; i < roomCount; i++) {
        carveInterior(roomX[i], roomY[i], roomX[i] + roomWidth[i] - 1, roomY[i] + roomHeight[i] - 1);
    }
    if (roomCount === 2) {
        carveCorridor(
            roomCentreX(0, ROOM_CORRIDOR_WIDTH), roomCentreY(0, ROOM_CORRIDOR_WIDTH),
            roomCentreX(1, ROOM_CORRIDOR_WIDTH), roomCentreY(1, ROOM_CORRIDOR_WIDTH),
            ROOM_CORRIDOR_WIDTH, chunkRandom.next() < 0.5,
        );
    }
    connectOpening(TOP, true, 0, INNER_MIN);
    connectOpening(BOTTOM, true, LAST_TILE, INNER_MAX);
    connectOpening(LEFT, false, 0, INNER_MIN);
    connectOpening(RIGHT, false, LAST_TILE, INNER_MAX);
}

function wallDirection(x : number, y : number) : Direction {
    if (isFloor(x, y + 1)) return Direction.NORTH;
    if (isFloor(x, y - 1)) return Direction.SOUTH;
    if (isFloor(x + 1, y)) return Direction.WEST;
    if (isFloor(x - 1, y)) return Direction.EAST;
    if (isFloor(x + 1, y + 1)) return Direction.NORTH_WEST;
    if (isFloor(x - 1, y + 1)) return Direction.NORTH_EAST;
    if (isFloor(x + 1, y - 1)) return Direction.SOUTH_WEST;
    if (isFloor(x - 1, y - 1)) return Direction.SOUTH_EAST;
    return Direction.NONE;
}

function isNextToFloor(x : number, y : number) {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if ((dx !== 0 || dy !== 0) && isFloor(x + dx, y + dy)) {
                return true;
            }
        }
    }
    return false;
}

function isSurroundedByFloor(x : number, y : number) {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (!isFloor(x + dx, y + dy)) {
                return false;
            }
        }
    }
    return true;
}

function addDoor(side : DoorSide, opening : number) {
    doorSide[doorCount] = side;
    doorStart[doorCount] = openingStart[opening];
    doorWidth[doorCount] = openingWidth[opening];
    doorCount++;
}

function placeOwnedDoors() {
    doorCount = 0;
    if (openingExists[TOP] === 1 && openingHasDoor[TOP] === 1) addDoor(DoorSide.TOP, TOP);
    if (openingExists[LEFT] === 1 && openingHasDoor[LEFT] === 1) addDoor(DoorSide.LEFT, LEFT);
}

function isDoorTile(x : number, y : number) {
    for (let i = 0; i < doorCount; i++) {
        const isTop = doorSide[i] === DoorSide.TOP;
        const position = isTop ? x : y;
        const isOnDoorEdge = isTop ? y === 0 : x === 0;
        if (isOnDoorEdge && position >= doorStart[i] && position < doorStart[i] + doorWidth[i]) {
            return true;
        }
    }
    return false;
}

function letsLightThroughWhenDoorsClosed(x : number, y : number) {
    return isFloor(x, y) && !isDoorTile(x, y);
}

function isCornerVertex(vx : number, vy : number) {
    const topLeft = letsLightThroughWhenDoorsClosed(vx - 1, vy - 1);
    const topRight = letsLightThroughWhenDoorsClosed(vx, vy - 1);
    const bottomLeft = letsLightThroughWhenDoorsClosed(vx - 1, vy);
    const bottomRight = letsLightThroughWhenDoorsClosed(vx, vy);
    const floorCount = Number(topLeft) + Number(topRight) + Number(bottomLeft) + Number(bottomRight);
    const isDiagonalPair = floorCount === 2 && topLeft === bottomRight;
    return floorCount === 1 || floorCount === 3 || isDiagonalPair;
}

function findOpenTilesInRoom(room : number) {
    openTileCount = 0;
    const right = roomX[room] + roomWidth[room];
    const bottom = roomY[room] + roomHeight[room];
    for (let y = roomY[room]; y < bottom; y++) {
        for (let x = roomX[room]; x < right; x++) {
            if (isSurroundedByFloor(x, y)) {
                openTileX[openTileCount] = x;
                openTileY[openTileCount] = y;
                openTileCount++;
            }
        }
    }
}

function fillTiles(cx : number, cy : number) {
    const originX = cx * CHUNK_TILES;
    const originY = cy * CHUNK_TILES;
    wallDirections.fill(0);
    floorRotations.fill(0);
    cornerFloats = 0;
    openFloorFloats = 0;
    for (let y = 0; y <= LAST_TILE; y++) {
        for (let x = 0; x <= LAST_TILE; x++) {
            const index = tileIndex(x, y);
            if (isDoorTile(x, y)) {
                tiles[index] = TileType.DOOR;
            } else if (isFloor(x, y)) {
                tiles[index] = TileType.FLOOR;
                floorRotations[index] = chunkRandom.int(0, 3);
                if (isSurroundedByFloor(x, y)) {
                    openFloor[openFloorFloats++] = tileCentre(originX + x);
                    openFloor[openFloorFloats++] = tileCentre(originY + y);
                }
            } else if (isNextToFloor(x, y)) {
                tiles[index] = TileType.WALL;
                wallDirections[index] = wallDirection(x, y);
            } else {
                tiles[index] = TileType.ROCK;
            }
            if (isCornerVertex(x, y)) {
                corners[cornerFloats++] = (originX + x) * TILE_SIZE;
                corners[cornerFloats++] = (originY + y) * TILE_SIZE;
            }
        }
    }
}

function placeZombies(cx : number, cy : number) {
    zombieSpawnFloats = 0;
    if (cx === 0 && cy === 0) return;
    for (let room = 0; room < roomCount; room++) {
        findOpenTilesInRoom(room);
        const zombieCount = Math.min(chunkRandom.int(MIN_ZOMBIES_PER_ROOM, MAX_ZOMBIES_PER_ROOM), openTileCount);
        for (let i = 0; i < zombieCount; i++) {
            const pick = chunkRandom.int(i, openTileCount - 1);
            const x = openTileX[pick];
            const y = openTileY[pick];
            openTileX[pick] = openTileX[i];
            openTileY[pick] = openTileY[i];
            openTileX[i] = x;
            openTileY[i] = y;
            zombieSpawns[zombieSpawnFloats++] = tileCentre(cx * CHUNK_TILES + x);
            zombieSpawns[zombieSpawnFloats++] = tileCentre(cy * CHUNK_TILES + y);
        }
    }
}

function placeLamps(seed : number, cx : number, cy : number) {
    spawnRandom.seed(hashChunk(seed, LAMP_SALT, cx, cy));
    lampSpawnFloats = 0;
    for (let room = 0; room < roomCount; room++) {
        if (spawnRandom.next() >= LAMP_CHANCE_PER_ROOM) continue;
        findOpenTilesInRoom(room);
        if (openTileCount === 0) continue;
        const pick = spawnRandom.int(0, openTileCount - 1);
        lampSpawns[lampSpawnFloats++] = tileCentre(cx * CHUNK_TILES + openTileX[pick]);
        lampSpawns[lampSpawnFloats++] = tileCentre(cy * CHUNK_TILES + openTileY[pick]);
        lampSpawns[lampSpawnFloats++] = spawnRandom.next();
    }
}

function mountWallLight(cx : number, cy : number, x : number, y : number, wallX : number, wallY : number, facing : number, side : number, tintRoll : number) {
    const mountKey = tileIndex(x, y) * SIDES + side;
    if (isFloor(x + wallX, y + wallY) || mounted[mountKey] === 1) return;
    mounted[mountKey] = 1;
    wallLightSpawns[wallLightSpawnFloats++] = (cx * CHUNK_TILES + x + 0.5) * TILE_SIZE + wallX * REACH_TO_WALL;
    wallLightSpawns[wallLightSpawnFloats++] = (cy * CHUNK_TILES + y + 0.5) * TILE_SIZE + wallY * REACH_TO_WALL;
    wallLightSpawns[wallLightSpawnFloats++] = facing;
    wallLightSpawns[wallLightSpawnFloats++] = tintRoll;
}

function placeWallLights(seed : number, cx : number, cy : number) {
    spawnRandom.seed(hashChunk(seed, WALL_LIGHT_SALT, cx, cy));
    wallLightSpawnFloats = 0;
    mounted.fill(0);
    for (let room = 0; room < roomCount; room++) {
        if (spawnRandom.next() >= WALL_LIT_ROOM_CHANCE) continue;
        const tintRoll = spawnRandom.next();
        const offset = spawnRandom.int(0, WALL_LIGHT_SPACING - 1);
        const left = roomX[room];
        const top = roomY[room];
        const right = left + roomWidth[room] - 1;
        const bottom = top + roomHeight[room] - 1;
        for (let x = left + 1; x < right; x++) {
            if ((x - left + offset) % WALL_LIGHT_SPACING !== 0) continue;
            mountWallLight(cx, cy, x, top, 0, -1, FACING_DOWN, 0, tintRoll);
            mountWallLight(cx, cy, x, bottom, 0, 1, FACING_UP, 1, tintRoll);
        }
        for (let y = top + 1; y < bottom; y++) {
            if ((y - top + offset) % WALL_LIGHT_SPACING !== 0) continue;
            mountWallLight(cx, cy, left, y, -1, 0, FACING_RIGHT, 2, tintRoll);
            mountWallLight(cx, cy, right, y, 1, 0, FACING_LEFT, 3, tintRoll);
        }
    }
}

function copyDoors() : ChunkDoor[] {
    const doors : ChunkDoor[] = [];
    for (let i = 0; i < doorCount; i++) {
        doors.push({ side: doorSide[i], start: doorStart[i], width: doorWidth[i] });
    }
    return doors;
}

export function generateChunkWithoutAllocation(seed : number, cx : number, cy : number) : ChunkData {
    chunkRandom.seed(hashChunk(seed, CHUNK_SALT, cx, cy));
    placeChunkOpenings(seed, cx, cy);
    layOutFloor();
    placeOwnedDoors();
    fillTiles(cx, cy);
    placeZombies(cx, cy);
    placeLamps(seed, cx, cy);
    placeWallLights(seed, cx, cy);
    return {
        cx,
        cy,
        tiles: new Uint8Array(tiles),
        lampSpawns: lampSpawns.slice(0, lampSpawnFloats),
        wallLightSpawns: wallLightSpawns.slice(0, wallLightSpawnFloats),
        wallDirections: new Uint8Array(wallDirections),
        floorRotations: new Uint8Array(floorRotations),
        corners: corners.slice(0, cornerFloats),
        openFloor: openFloor.slice(0, openFloorFloats),
        zombieSpawns: zombieSpawns.slice(0, zombieSpawnFloats),
        doors: copyDoors(),
    };
}
