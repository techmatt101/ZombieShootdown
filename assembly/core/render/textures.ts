import { MAX_CHUNKS } from '../../world/ChunkStreamer';

export const TEXTURE_PLAYER: i32 = 0;
export const TEXTURE_ZOMBIE: i32 = 1;
export const TEXTURE_ZOMBIE_EYES: i32 = 2;
export const TEXTURE_ZOMBIE_DEATH: i32 = 3;
export const TEXTURE_FLASH_GLOW: i32 = 4;
export const TEXTURE_BUNNY: i32 = 5;
export const LAMP_COLOUR_COUNT: i32 = 5;
export const TEXTURE_LAMP_LIT: i32 = 10;
export const TEXTURE_LAMP_BROKEN: i32 = TEXTURE_LAMP_LIT + LAMP_COLOUR_COUNT;
export const WALL_LIGHT_COLOUR_COUNT: i32 = 4;
export const TEXTURE_WALL_LIGHT_LIT: i32 = 20;
export const TEXTURE_WALL_LIGHT_BROKEN: i32 = TEXTURE_WALL_LIGHT_LIT + WALL_LIGHT_COLOUR_COUNT;
export const TEXTURE_DOOR: i32 = 32;
export const MIN_DOOR_WIDTH: i32 = 2;
export const MAX_DOOR_WIDTH: i32 = 3;
export const TEXTURE_CHUNK: i32 = 64;
export const MAX_TEXTURES: i32 = TEXTURE_CHUNK + MAX_CHUNKS;

export const textureWidth = new StaticArray<f64>(MAX_TEXTURES);
export const textureHeight = new StaticArray<f64>(MAX_TEXTURES);
export const textureHasNormals = new StaticArray<bool>(MAX_TEXTURES);

export function registerTexture(id: i32, sheetWidth: f64, sheetHeight: f64, hasNormals: bool): void {
    unchecked(textureWidth[id] = sheetWidth);
    unchecked(textureHeight[id] = sheetHeight);
    unchecked(textureHasNormals[id] = hasNormals);
}

export function doorTexture(side: i32, widthInTiles: i32, isOpen: bool): i32 {
    const doorsPerSide = (MAX_DOOR_WIDTH - MIN_DOOR_WIDTH + 1) * 2;
    return TEXTURE_DOOR + side * doorsPerSide + (widthInTiles - MIN_DOOR_WIDTH) * 2 + (isOpen ? 1 : 0);
}

export function chunkTexture(slot: i32): i32 {
    return TEXTURE_CHUNK + slot;
}
