const TILE_SIZE: f64 = 42;
const CHUNK_TILES: i32 = 16;
const LAST_TILE: i32 = CHUNK_TILES - 1;
const TILE_COUNT: i32 = CHUNK_TILES * CHUNK_TILES;

const ROCK: u8 = 0;
const WALL: u8 = 1;
const FLOOR: u8 = 2;
const DOOR: u8 = 3;

const DIRECTION_NONE: u8 = 0;
const DIRECTION_NORTH: u8 = 1;
const DIRECTION_NORTH_EAST: u8 = 2;
const DIRECTION_EAST: u8 = 3;
const DIRECTION_SOUTH: u8 = 5;
const DIRECTION_SOUTH_EAST: u8 = 4;
const DIRECTION_SOUTH_WEST: u8 = 6;
const DIRECTION_WEST: u8 = 7;
const DIRECTION_NORTH_WEST: u8 = 8;

const DOOR_SIDE_TOP: i32 = 0;
const DOOR_SIDE_LEFT: i32 = 1;

const OPENING_CHANCE: f64 = 0.75;
const DOOR_CHANCE: f64 = 0.6;
const EDGE_MARGIN: i32 = 3;
const HORIZONTAL_EDGE: i32 = 1;
const VERTICAL_EDGE: i32 = 2;
const CHUNK_SALT: i32 = 3;
const INNER_MIN: i32 = 1;
const INNER_MAX: i32 = LAST_TILE - 1;
const MIN_ROOM_SIZE: i32 = 4;
const MAX_ROOM_SIZE: i32 = 9;
const SECOND_ROOM_CHANCE: f64 = 0.6;
const ROOM_CORRIDOR_WIDTH: i32 = 2;
const MIN_ZOMBIES_PER_ROOM: i32 = 2;
const MAX_ZOMBIES_PER_ROOM: i32 = 5;
const LAMP_SALT: i32 = 4;
const LAMP_CHANCE_PER_ROOM: f64 = 0.7;
const WALL_LIGHT_SALT: i32 = 5;
const WALL_LIT_ROOM_CHANCE: f64 = 0.55;
const WALL_LIGHT_SPACING: i32 = 2;
const WALL_LIGHT_INSET: f64 = 5;
const REACH_TO_WALL: f64 = TILE_SIZE / 2 - WALL_LIGHT_INSET;
const FACING_RIGHT: f64 = 0;
const FACING_DOWN: f64 = Math.PI / 2;
const FACING_LEFT: f64 = Math.PI;
const FACING_UP: f64 = -Math.PI / 2;
const SIDES: i32 = 4;

const TOP: i32 = 0;
const BOTTOM: i32 = 1;
const LEFT: i32 = 2;
const RIGHT: i32 = 3;

const MAX_ROOMS: i32 = 2;
const MAX_ROOM_TILES: i32 = MAX_ROOM_SIZE * MAX_ROOM_SIZE;
const MAX_DOORS: i32 = 2;
const INTS_PER_DOOR: i32 = 3;
const MAX_WALL_LIGHTS: i32 = 64;
const FLOATS_PER_LAMP_SPAWN: i32 = 3;
const FLOATS_PER_WALL_LIGHT_SPAWN: i32 = 4;

class Random {
    state: u32 = 0;

    seed(value: u32): void {
        this.state = value;
    }

    next(): f64 {
        const state = this.state + 0x6d2b79f5;
        this.state = state;
        let mixed: u32 = (state ^ (state >> 15)) * (1 | state);
        mixed = (mixed + (mixed ^ (mixed >> 7)) * (61 | mixed)) ^ mixed;
        return <f64>(mixed ^ (mixed >> 14)) / 4294967296.0;
    }

    int(min: i32, max: i32): i32 {
        return <i32>Math.floor(this.next() * <f64>(max - min + 1)) + min;
    }
}

function mixHash(hash: u32, value: u32): u32 {
    const mixed = (hash ^ value) * 0x9e3779b1;
    return mixed ^ (mixed >> 15);
}

function hashCoords(seed: i32, salt: i32, cx: i32, cy: i32): u32 {
    let hash: u32 = 0x811c9dc5;
    hash = mixHash(hash, seed);
    hash = mixHash(hash, salt);
    hash = mixHash(hash, cx);
    hash = mixHash(hash, cy);
    hash = (hash ^ (hash >> 16)) * 0x85ebca6b;
    hash = (hash ^ (hash >> 13)) * 0xc2b2ae35;
    return hash ^ (hash >> 16);
}

const chunkRandom = new Random();
const edgeRandom = new Random();
const spawnRandom = new Random();

const openingExists = new StaticArray<bool>(SIDES);
const openingStart = new StaticArray<i32>(SIDES);
const openingWidth = new StaticArray<i32>(SIDES);
const openingHasDoor = new StaticArray<bool>(SIDES);

const floor = new StaticArray<u8>(TILE_COUNT);
const mounted = new StaticArray<u8>(TILE_COUNT * SIDES);

const roomX = new StaticArray<i32>(MAX_ROOMS);
const roomY = new StaticArray<i32>(MAX_ROOMS);
const roomWidth = new StaticArray<i32>(MAX_ROOMS);
const roomHeight = new StaticArray<i32>(MAX_ROOMS);
let roomCount: i32 = 0;

const openTileX = new StaticArray<i32>(MAX_ROOM_TILES);
const openTileY = new StaticArray<i32>(MAX_ROOM_TILES);
let openTileCount: i32 = 0;

const tiles = new StaticArray<u8>(TILE_COUNT);
const wallDirections = new StaticArray<u8>(TILE_COUNT);
const floorRotations = new StaticArray<u8>(TILE_COUNT);
const corners = new StaticArray<f32>(TILE_COUNT * 2);
const openFloor = new StaticArray<f32>(TILE_COUNT * 2);
const zombieSpawns = new StaticArray<f32>(MAX_ROOMS * MAX_ZOMBIES_PER_ROOM * 2);
const lampSpawns = new StaticArray<f32>(MAX_ROOMS * FLOATS_PER_LAMP_SPAWN);
const wallLightSpawns = new StaticArray<f32>(MAX_WALL_LIGHTS * FLOATS_PER_WALL_LIGHT_SPAWN);
const doors = new StaticArray<i32>(MAX_DOORS * INTS_PER_DOOR);

let cornerFloats: i32 = 0;
let openFloorFloats: i32 = 0;
let zombieSpawnFloats: i32 = 0;
let lampSpawnFloats: i32 = 0;
let wallLightSpawnFloats: i32 = 0;
let doorCount: i32 = 0;

@inline
function tileIndex(x: i32, y: i32): i32 {
    return x + y * CHUNK_TILES;
}

@inline
function tileCentre(tile: i32): f32 {
    return <f32>((<f64>tile + 0.5) * TILE_SIZE);
}

function isSpawnChunkEdge(orientation: i32, cx: i32, cy: i32): bool {
    return orientation == HORIZONTAL_EDGE
        ? cx == 0 && (cy == 0 || cy == 1)
        : cy == 0 && (cx == 0 || cx == 1);
}

function placeEdgeOpening(side: i32, seed: i32, orientation: i32, cx: i32, cy: i32): void {
    edgeRandom.seed(hashCoords(seed, orientation, cx, cy));
    const isOpen = edgeRandom.next() < OPENING_CHANCE;
    if (!isOpen && !isSpawnChunkEdge(orientation, cx, cy)) {
        unchecked(openingExists[side] = false);
        return;
    }
    const width = edgeRandom.int(2, 3);
    unchecked(openingExists[side] = true);
    unchecked(openingWidth[side] = width);
    unchecked(openingStart[side] = edgeRandom.int(EDGE_MARGIN, CHUNK_TILES - EDGE_MARGIN - width));
    unchecked(openingHasDoor[side] = edgeRandom.next() < DOOR_CHANCE);
}

function placeChunkOpenings(seed: i32, cx: i32, cy: i32): void {
    placeEdgeOpening(TOP, seed, HORIZONTAL_EDGE, cx, cy);
    placeEdgeOpening(BOTTOM, seed, HORIZONTAL_EDGE, cx, cy + 1);
    placeEdgeOpening(LEFT, seed, VERTICAL_EDGE, cx, cy);
    placeEdgeOpening(RIGHT, seed, VERTICAL_EDGE, cx + 1, cy);
}

@inline
function covers(side: i32, position: i32): bool {
    if (!unchecked(openingExists[side])) return false;
    const start = unchecked(openingStart[side]);
    return position >= start && position < start + unchecked(openingWidth[side]);
}

@inline
function clampInner(value: i32): i32 {
    return min(max(value, INNER_MIN), INNER_MAX);
}

function carveInterior(x0: i32, y0: i32, x1: i32, y1: i32): void {
    const left = clampInner(min(x0, x1));
    const right = clampInner(max(x0, x1));
    const top = clampInner(min(y0, y1));
    const bottom = clampInner(max(y0, y1));
    for (let y = top; y <= bottom; y++) {
        for (let x = left; x <= right; x++) {
            unchecked(floor[tileIndex(x, y)] = 1);
        }
    }
}

function carveCorridor(fromX: i32, fromY: i32, toX: i32, toY: i32, width: i32, verticalFirst: bool): void {
    const cornerX = verticalFirst ? fromX : toX;
    const cornerY = verticalFirst ? toY : fromY;
    carveInterior(fromX, fromY, cornerX + width - 1, cornerY + width - 1);
    carveInterior(cornerX, cornerY, toX + width - 1, toY + width - 1);
}

function carveBorderOpening(side: i32, isHorizontalEdge: bool, borderIndex: i32): void {
    const start = unchecked(openingStart[side]);
    const end = start + unchecked(openingWidth[side]);
    for (let i = start; i < end; i++) {
        const index = isHorizontalEdge ? tileIndex(i, borderIndex) : tileIndex(borderIndex, i);
        unchecked(floor[index] = 1);
    }
}

function isFloor(x: i32, y: i32): bool {
    const insideX = x >= 0 && x <= LAST_TILE;
    const insideY = y >= 0 && y <= LAST_TILE;
    if (insideX && insideY) {
        return unchecked(floor[tileIndex(x, y)]) == 1;
    }
    if (y < 0) return insideX && covers(TOP, x);
    if (y > LAST_TILE) return insideX && covers(BOTTOM, x);
    if (x < 0) return covers(LEFT, y);
    return covers(RIGHT, y);
}

function placeRoom(): void {
    const width = chunkRandom.int(MIN_ROOM_SIZE, MAX_ROOM_SIZE);
    const height = chunkRandom.int(MIN_ROOM_SIZE, MAX_ROOM_SIZE);
    const x = chunkRandom.int(INNER_MIN, INNER_MAX - width + 1);
    const y = chunkRandom.int(INNER_MIN, INNER_MAX - height + 1);
    unchecked(roomX[roomCount] = x);
    unchecked(roomY[roomCount] = y);
    unchecked(roomWidth[roomCount] = width);
    unchecked(roomHeight[roomCount] = height);
    roomCount++;
}

@inline
function roomCentreX(room: i32, corridorWidth: i32): i32 {
    return unchecked(roomX[room]) + (unchecked(roomWidth[room]) - corridorWidth) / 2;
}

@inline
function roomCentreY(room: i32, corridorWidth: i32): i32 {
    return unchecked(roomY[room]) + (unchecked(roomHeight[room]) - corridorWidth) / 2;
}

function hypotLikeV8(a: f64, b: f64): f64 {
    const absA = Math.abs(a);
    const absB = Math.abs(b);
    const largest = Math.max(absA, absB);
    if (largest == 0) return 0;
    const scaledA = absA / largest;
    const scaledB = absB / largest;
    return Math.sqrt(scaledA * scaledA + scaledB * scaledB) * largest;
}

function distanceToRoom(room: i32, x: i32, y: i32): f64 {
    const centreX = <f64>unchecked(roomX[room]) + <f64>unchecked(roomWidth[room]) / 2 - <f64>x;
    const centreY = <f64>unchecked(roomY[room]) + <f64>unchecked(roomHeight[room]) / 2 - <f64>y;
    return hypotLikeV8(centreX, centreY);
}

function nearestRoom(x: i32, y: i32): i32 {
    let nearest = 0;
    for (let i = 1; i < roomCount; i++) {
        if (distanceToRoom(i, x, y) < distanceToRoom(nearest, x, y)) {
            nearest = i;
        }
    }
    return nearest;
}

function connectOpening(side: i32, isHorizontalEdge: bool, borderIndex: i32, firstInnerIndex: i32): void {
    if (!unchecked(openingExists[side])) return;
    carveBorderOpening(side, isHorizontalEdge, borderIndex);
    const start = unchecked(openingStart[side]);
    const width = unchecked(openingWidth[side]);
    const startX = isHorizontalEdge ? start : firstInnerIndex;
    const startY = isHorizontalEdge ? firstInnerIndex : start;
    const target = nearestRoom(startX, startY);
    carveCorridor(startX, startY, roomCentreX(target, width), roomCentreY(target, width), width, isHorizontalEdge);
}

function layOutFloor(): void {
    memory.fill(changetype<usize>(floor), 0, TILE_COUNT);
    roomCount = 0;
    placeRoom();
    if (chunkRandom.next() < SECOND_ROOM_CHANCE) {
        placeRoom();
    }
    for (let i = 0; i < roomCount; i++) {
        const x = unchecked(roomX[i]);
        const y = unchecked(roomY[i]);
        carveInterior(x, y, x + unchecked(roomWidth[i]) - 1, y + unchecked(roomHeight[i]) - 1);
    }
    if (roomCount == 2) {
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

function wallDirection(x: i32, y: i32): u8 {
    if (isFloor(x, y + 1)) return DIRECTION_NORTH;
    if (isFloor(x, y - 1)) return DIRECTION_SOUTH;
    if (isFloor(x + 1, y)) return DIRECTION_WEST;
    if (isFloor(x - 1, y)) return DIRECTION_EAST;
    if (isFloor(x + 1, y + 1)) return DIRECTION_NORTH_WEST;
    if (isFloor(x - 1, y + 1)) return DIRECTION_NORTH_EAST;
    if (isFloor(x + 1, y - 1)) return DIRECTION_SOUTH_WEST;
    if (isFloor(x - 1, y - 1)) return DIRECTION_SOUTH_EAST;
    return DIRECTION_NONE;
}

function isNextToFloor(x: i32, y: i32): bool {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if ((dx != 0 || dy != 0) && isFloor(x + dx, y + dy)) {
                return true;
            }
        }
    }
    return false;
}

function isSurroundedByFloor(x: i32, y: i32): bool {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (!isFloor(x + dx, y + dy)) {
                return false;
            }
        }
    }
    return true;
}

function placeOwnedDoors(): void {
    doorCount = 0;
    if (unchecked(openingExists[TOP]) && unchecked(openingHasDoor[TOP])) {
        addDoor(DOOR_SIDE_TOP, unchecked(openingStart[TOP]), unchecked(openingWidth[TOP]));
    }
    if (unchecked(openingExists[LEFT]) && unchecked(openingHasDoor[LEFT])) {
        addDoor(DOOR_SIDE_LEFT, unchecked(openingStart[LEFT]), unchecked(openingWidth[LEFT]));
    }
}

function addDoor(side: i32, start: i32, width: i32): void {
    const offset = doorCount * INTS_PER_DOOR;
    unchecked(doors[offset] = side);
    unchecked(doors[offset + 1] = start);
    unchecked(doors[offset + 2] = width);
    doorCount++;
}

function isDoorTile(x: i32, y: i32): bool {
    for (let i = 0; i < doorCount; i++) {
        const offset = i * INTS_PER_DOOR;
        const isTop = unchecked(doors[offset]) == DOOR_SIDE_TOP;
        const position = isTop ? x : y;
        const isOnDoorEdge = isTop ? y == 0 : x == 0;
        const start = unchecked(doors[offset + 1]);
        if (isOnDoorEdge && position >= start && position < start + unchecked(doors[offset + 2])) {
            return true;
        }
    }
    return false;
}

@inline
function letsLightThroughWhenDoorsClosed(x: i32, y: i32): bool {
    return isFloor(x, y) && !isDoorTile(x, y);
}

function isCornerVertex(vx: i32, vy: i32): bool {
    const topLeft = letsLightThroughWhenDoorsClosed(vx - 1, vy - 1);
    const topRight = letsLightThroughWhenDoorsClosed(vx, vy - 1);
    const bottomLeft = letsLightThroughWhenDoorsClosed(vx - 1, vy);
    const bottomRight = letsLightThroughWhenDoorsClosed(vx, vy);
    const floorCount = <i32>topLeft + <i32>topRight + <i32>bottomLeft + <i32>bottomRight;
    const isDiagonalPair = floorCount == 2 && topLeft == bottomRight;
    return floorCount == 1 || floorCount == 3 || isDiagonalPair;
}

function findOpenTilesInRoom(room: i32): void {
    openTileCount = 0;
    const left = unchecked(roomX[room]);
    const top = unchecked(roomY[room]);
    const right = left + unchecked(roomWidth[room]);
    const bottom = top + unchecked(roomHeight[room]);
    for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
            if (isSurroundedByFloor(x, y)) {
                unchecked(openTileX[openTileCount] = x);
                unchecked(openTileY[openTileCount] = y);
                openTileCount++;
            }
        }
    }
}

function fillTiles(cx: i32, cy: i32): void {
    const originX = cx * CHUNK_TILES;
    const originY = cy * CHUNK_TILES;
    memory.fill(changetype<usize>(wallDirections), 0, TILE_COUNT);
    memory.fill(changetype<usize>(floorRotations), 0, TILE_COUNT);
    cornerFloats = 0;
    openFloorFloats = 0;

    for (let y = 0; y <= LAST_TILE; y++) {
        for (let x = 0; x <= LAST_TILE; x++) {
            const index = tileIndex(x, y);
            if (isDoorTile(x, y)) {
                unchecked(tiles[index] = DOOR);
            } else if (isFloor(x, y)) {
                unchecked(tiles[index] = FLOOR);
                unchecked(floorRotations[index] = <u8>chunkRandom.int(0, 3));
                if (isSurroundedByFloor(x, y)) {
                    unchecked(openFloor[openFloorFloats++] = tileCentre(originX + x));
                    unchecked(openFloor[openFloorFloats++] = tileCentre(originY + y));
                }
            } else if (isNextToFloor(x, y)) {
                unchecked(tiles[index] = WALL);
                unchecked(wallDirections[index] = wallDirection(x, y));
            } else {
                unchecked(tiles[index] = ROCK);
            }
            if (isCornerVertex(x, y)) {
                unchecked(corners[cornerFloats++] = <f32>(<f64>(originX + x) * TILE_SIZE));
                unchecked(corners[cornerFloats++] = <f32>(<f64>(originY + y) * TILE_SIZE));
            }
        }
    }
}

function placeZombies(cx: i32, cy: i32): void {
    zombieSpawnFloats = 0;
    if (cx == 0 && cy == 0) return;
    const originX = cx * CHUNK_TILES;
    const originY = cy * CHUNK_TILES;
    for (let room = 0; room < roomCount; room++) {
        findOpenTilesInRoom(room);
        const zombieCount = min(chunkRandom.int(MIN_ZOMBIES_PER_ROOM, MAX_ZOMBIES_PER_ROOM), openTileCount);
        for (let i = 0; i < zombieCount; i++) {
            const pick = chunkRandom.int(i, openTileCount - 1);
            const x = unchecked(openTileX[pick]);
            const y = unchecked(openTileY[pick]);
            unchecked(openTileX[pick] = openTileX[i]);
            unchecked(openTileY[pick] = openTileY[i]);
            unchecked(openTileX[i] = x);
            unchecked(openTileY[i] = y);
            unchecked(zombieSpawns[zombieSpawnFloats++] = tileCentre(originX + x));
            unchecked(zombieSpawns[zombieSpawnFloats++] = tileCentre(originY + y));
        }
    }
}

function placeLamps(seed: i32, cx: i32, cy: i32): void {
    spawnRandom.seed(hashCoords(seed, LAMP_SALT, cx, cy));
    lampSpawnFloats = 0;
    for (let room = 0; room < roomCount; room++) {
        if (spawnRandom.next() >= LAMP_CHANCE_PER_ROOM) continue;
        findOpenTilesInRoom(room);
        if (openTileCount == 0) continue;
        const pick = spawnRandom.int(0, openTileCount - 1);
        unchecked(lampSpawns[lampSpawnFloats++] = tileCentre(cx * CHUNK_TILES + unchecked(openTileX[pick])));
        unchecked(lampSpawns[lampSpawnFloats++] = tileCentre(cy * CHUNK_TILES + unchecked(openTileY[pick])));
        unchecked(lampSpawns[lampSpawnFloats++] = <f32>spawnRandom.next());
    }
}

function mountWallLight(cx: i32, cy: i32, x: i32, y: i32, wallX: i32, wallY: i32, facing: f64, side: i32, tintRoll: f64): void {
    const mountKey = tileIndex(x, y) * SIDES + side;
    if (isFloor(x + wallX, y + wallY) || unchecked(mounted[mountKey]) == 1) return;
    unchecked(mounted[mountKey] = 1);
    unchecked(wallLightSpawns[wallLightSpawnFloats++] = <f32>((<f64>(cx * CHUNK_TILES + x) + 0.5) * TILE_SIZE + <f64>wallX * REACH_TO_WALL));
    unchecked(wallLightSpawns[wallLightSpawnFloats++] = <f32>((<f64>(cy * CHUNK_TILES + y) + 0.5) * TILE_SIZE + <f64>wallY * REACH_TO_WALL));
    unchecked(wallLightSpawns[wallLightSpawnFloats++] = <f32>facing);
    unchecked(wallLightSpawns[wallLightSpawnFloats++] = <f32>tintRoll);
}

function placeWallLights(seed: i32, cx: i32, cy: i32): void {
    spawnRandom.seed(hashCoords(seed, WALL_LIGHT_SALT, cx, cy));
    wallLightSpawnFloats = 0;
    memory.fill(changetype<usize>(mounted), 0, TILE_COUNT * SIDES);
    for (let room = 0; room < roomCount; room++) {
        if (spawnRandom.next() >= WALL_LIT_ROOM_CHANCE) continue;
        const tintRoll = spawnRandom.next();
        const offset = spawnRandom.int(0, WALL_LIGHT_SPACING - 1);
        const left = unchecked(roomX[room]);
        const top = unchecked(roomY[room]);
        const right = left + unchecked(roomWidth[room]) - 1;
        const bottom = top + unchecked(roomHeight[room]) - 1;
        for (let x = left + 1; x < right; x++) {
            if ((x - left + offset) % WALL_LIGHT_SPACING != 0) continue;
            mountWallLight(cx, cy, x, top, 0, -1, FACING_DOWN, 0, tintRoll);
            mountWallLight(cx, cy, x, bottom, 0, 1, FACING_UP, 1, tintRoll);
        }
        for (let y = top + 1; y < bottom; y++) {
            if ((y - top + offset) % WALL_LIGHT_SPACING != 0) continue;
            mountWallLight(cx, cy, left, y, -1, 0, FACING_RIGHT, 2, tintRoll);
            mountWallLight(cx, cy, right, y, 1, 0, FACING_LEFT, 3, tintRoll);
        }
    }
}

export function generate(seed: i32, cx: i32, cy: i32): void {
    chunkRandom.seed(hashCoords(seed, CHUNK_SALT, cx, cy));
    placeChunkOpenings(seed, cx, cy);
    layOutFloor();
    placeOwnedDoors();
    fillTiles(cx, cy);
    placeZombies(cx, cy);
    placeLamps(seed, cx, cy);
    placeWallLights(seed, cx, cy);
}

export function tilesPointer(): usize { return changetype<usize>(tiles); }
export function wallDirectionsPointer(): usize { return changetype<usize>(wallDirections); }
export function floorRotationsPointer(): usize { return changetype<usize>(floorRotations); }
export function cornersPointer(): usize { return changetype<usize>(corners); }
export function openFloorPointer(): usize { return changetype<usize>(openFloor); }
export function zombieSpawnsPointer(): usize { return changetype<usize>(zombieSpawns); }
export function lampSpawnsPointer(): usize { return changetype<usize>(lampSpawns); }
export function wallLightSpawnsPointer(): usize { return changetype<usize>(wallLightSpawns); }
export function doorsPointer(): usize { return changetype<usize>(doors); }

export function cornerFloatCount(): i32 { return cornerFloats; }
export function openFloorFloatCount(): i32 { return openFloorFloats; }
export function zombieSpawnFloatCount(): i32 { return zombieSpawnFloats; }
export function lampSpawnFloatCount(): i32 { return lampSpawnFloats; }
export function wallLightSpawnFloatCount(): i32 { return wallLightSpawnFloats; }
export function doorCountValue(): i32 { return doorCount; }
