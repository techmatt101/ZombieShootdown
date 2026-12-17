export enum ZsTexture {
    PLAYER = 0,
    ZOMBIE = 1,
    ZOMBIE_EYES = 2,
    ZOMBIE_DEATH = 3,
    FLASH_GLOW = 4,
    BUNNY = 5,
    CROSSHAIR = 6,
    LAMP_LIT = 10,
    LAMP_BROKEN = 15,
    WALL_LIGHT_LIT = 20,
    WALL_LIGHT_BROKEN = 24,
    DOOR = 32,
}

export const LAMP_COLOUR_COUNT : i32 = 5;
export const WALL_LIGHT_COLOUR_COUNT : i32 = 4;
export const MIN_DOOR_WIDTH : i32 = 2;
export const MAX_DOOR_WIDTH : i32 = 3;
export const DOOR_SIDE_TOP : i32 = 0;
export const DOOR_SIDE_LEFT : i32 = 1;
export const LAST_TEXTURE : i32 = ZsTexture.DOOR + 2 * (MAX_DOOR_WIDTH - MIN_DOOR_WIDTH + 1) * 2 - 1;
export const FRAMES_PER_TEXTURE : i32 = 8;
export const NO_SPRITE : i32 = 0;

export enum PlayerFrame {
    FIRING_FIRST = 0,
    IDLE = 4,
}

export const PLAYER_FRAMES : i32 = 5;
export const ZOMBIE_FRAMES : i32 = 2;
export const ZOMBIE_DEATH_FRAMES : i32 = 4;

export function spriteOf(texture : i32, frame : i32) : i32 {
    return 1 + texture * FRAMES_PER_TEXTURE + frame;
}

export function textureOfSprite(sprite : i32) : i32 {
    return i32(Math.floor(f64(sprite - 1) / f64(FRAMES_PER_TEXTURE)));
}

export function frameOfSprite(sprite : i32) : i32 {
    return sprite - 1 - textureOfSprite(sprite) * FRAMES_PER_TEXTURE;
}

export function doorTexture(side : i32, widthInTiles : i32, isOpen : boolean) : i32 {
    const doorsPerSide = (MAX_DOOR_WIDTH - MIN_DOOR_WIDTH + 1) * 2;
    return ZsTexture.DOOR + side * doorsPerSide + (widthInTiles - MIN_DOOR_WIDTH) * 2 + (isOpen ? 1 : 0);
}
