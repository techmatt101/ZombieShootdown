export const TEXTURE_PLAYER = 0;
export const TEXTURE_ZOMBIE = 1;
export const TEXTURE_ZOMBIE_EYES = 2;
export const TEXTURE_ZOMBIE_DEATH = 3;
export const TEXTURE_FLASH_GLOW = 4;
export const TEXTURE_BUNNY = 5;
export const TEXTURE_LAMP_LIT = 10;
export const LAMP_COLOUR_COUNT = 5;
export const TEXTURE_LAMP_BROKEN = TEXTURE_LAMP_LIT + LAMP_COLOUR_COUNT;
export const TEXTURE_WALL_LIGHT_LIT = 20;
export const WALL_LIGHT_COLOUR_COUNT = 4;
export const TEXTURE_WALL_LIGHT_BROKEN = TEXTURE_WALL_LIGHT_LIT + WALL_LIGHT_COLOUR_COUNT;
export const TEXTURE_DOOR = 32;
export const MIN_DOOR_WIDTH = 2;
export const MAX_DOOR_WIDTH = 3;
export const TEXTURE_CHUNK = 64;
export const MAX_CHUNKS = 192;
export const MAX_TEXTURES = TEXTURE_CHUNK + MAX_CHUNKS;
export const NO_TEXTURE = -1;

export const DOOR_SIDE_TOP = 0;
export const DOOR_SIDE_LEFT = 1;

export function doorTextureId(side : number, widthInTiles : number, isOpen : boolean) {
    const doorsPerSide = (MAX_DOOR_WIDTH - MIN_DOOR_WIDTH + 1) * 2;
    return TEXTURE_DOOR + side * doorsPerSide + (widthInTiles - MIN_DOOR_WIDTH) * 2 + (isOpen ? 1 : 0);
}

export function chunkTextureId(slot : number) {
    return TEXTURE_CHUNK + slot;
}
