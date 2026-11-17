export const TILE_SIZE: f64 = 42;
export const CHUNK_SHIFT: i32 = 4;
export const CHUNK_TILES: i32 = 1 << CHUNK_SHIFT;
export const LAST_TILE: i32 = CHUNK_TILES - 1;
export const TILE_COUNT: i32 = CHUNK_TILES * CHUNK_TILES;
export const CHUNK_SIZE: f64 = TILE_SIZE * <f64>CHUNK_TILES;

export const ROCK: u8 = 0;
export const WALL: u8 = 1;
export const FLOOR: u8 = 2;
export const DOOR: u8 = 3;

export function tileIndex(x: i32, y: i32): i32 {
    return x + y * CHUNK_TILES;
}

export function tileOf(position: f64): i32 {
    return <i32>Math.floor(position / TILE_SIZE);
}

export function chunkOf(position: f64): i32 {
    return <i32>Math.floor(position / CHUNK_SIZE);
}
