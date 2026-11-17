import {
    KIND_BULLET, KIND_BUNNY, KIND_DEAD_ZOMBIE, KIND_DOOR, KIND_GUN, KIND_LAMP, KIND_MUZZLE_FLASH, KIND_PLAYER, KIND_TORCH, KIND_WALL_LIGHT, KIND_ZOMBIE,
    INTERACTABLE, NO_ENTITY, SPRITE, addComponents, createEntity, facing, height, setEnabled, width,
} from './store';
import {
    COLLIDES_WITH_EVERYTHING, LAYER_DEFAULT, LAYER_ENEMY, LAYER_PLAYER, LAYER_PROJECTILE, LAYER_PROP, NO_TEXTURE, PLAYER_SHOT,
    SHAPE_BOX, SHAPE_CIRCLE, SHAPE_POINT, ZOMBIE_BITE, Z_BACKGROUND, Z_ENEMY, Z_FOREGROUND, Z_FOREGROUND_GLOW, Z_FOREGROUND_ITEM, Z_PROP,
    addAI, addAnimation, addCollision, addDamage, addDoor, addFlicker, addHealth, addLamp, addLight, addMovement, addMuzzleFlash,
    addShadow, addSprite, brokenTexture, closedTexture, doorSide, doorTileX, doorTileY, doorTiles, emissive, isAdditive,
    isHiddenOutOfSight, isSight, lampBroken, lampSeed, litTexture, openTexture, setCone, setGlowColour, setHealth, setLightColour,
    sinceBroken, texture, glow, fade, opacity,
} from './components';
import {
    LAMP_COLOUR_COUNT, TEXTURE_BUNNY, TEXTURE_FLASH_GLOW, TEXTURE_LAMP_BROKEN, TEXTURE_LAMP_LIT, TEXTURE_PLAYER, TEXTURE_WALL_LIGHT_BROKEN,
    TEXTURE_WALL_LIGHT_LIT, TEXTURE_ZOMBIE, TEXTURE_ZOMBIE_DEATH, TEXTURE_ZOMBIE_EYES, WALL_LIGHT_COLOUR_COUNT, doorTexture,
} from '../render/textures';
import { ANIMATION_PLAYER_FIRING, ANIMATION_ZOMBIE_DYING, ANIMATION_ZOMBIE_SHAMBLE, startAnimation } from '../render/animations';
import { CHUNK_TILES, TILE_SIZE } from '../world/constants';
import { DOOR_SIDE_TOP } from '../world/generateChunk';
import { Random } from '../world/random';

export const VIEW_DISTANCE: f64 = 1400;
const PLAYER_SPEED: f64 = 30;
const PLAYER_HEALTH: f64 = 400;
const PLAYER_BOX: f64 = 48;
const BODY_RADIUS: f64 = 21;
const PLAYER_DRAWN_WIDTH: f64 = 78;
const PLAYER_DRAWN_HEIGHT: f64 = 47;

const TORCH_RADIUS: f64 = 700;
const TORCH_HALF_ANGLE: f64 = 0.6;
const TORCH_BRIGHTNESS: f64 = 1.7;
const TORCH_FADE: f64 = 1.8;
const TORCH_FLICKER_SEED: f64 = 3;

export const GUN_LENGTH: f64 = 14;
const GUN_THICKNESS: f64 = 5;
const BULLET_LENGTH: f64 = 8;
const BULLET_THICKNESS: f64 = 5;
const BULLET_SPEED: f64 = 80;
const BULLET_DAMAGE: f64 = 30;

const FLASH_LIGHT_RADIUS: f64 = 600;
const FLASH_PEAK_BRIGHTNESS: f64 = 1.5;
const FLASH_LIGHT_GLOW: f64 = 0.75;
const FLASH_GLOW_SIZE: f64 = 140;

const MIN_CHASE_SPEED: i32 = 14;
const MAX_CHASE_SPEED: i32 = 25;
const ZOMBIE_HEALTH: f64 = 100;
const BITE_DAMAGE: f64 = 6;
const BITE_COOLDOWN: f64 = 1;
const ZOMBIE_DRAWN_WIDTH: f64 = 62;
const ZOMBIE_DRAWN_HEIGHT: f64 = 48;
const FULL_TURN: f64 = Math.PI * 2;

const DEATH_DRAWN_SIZE: f64 = 73;

const LAMP_RADIUS: f64 = 340;
const LAMP_GLOW: f64 = 0.3;
const LAMP_BODY_RADIUS: f64 = 11;
const LAMP_TOUGHNESS: f64 = 1;
const LAMP_SIZE: f64 = 28;
const LAMP_SEED_SCALE: f64 = 1000;
export const SPUTTER_DURATION: f64 = 6;

const WALL_LIGHT_RADIUS: f64 = 190;
const WALL_LIGHT_BRIGHTNESS: f64 = 0.55;
const WALL_LIGHT_FADE: f64 = 1.6;
const WALL_LIGHT_HALF_ANGLE: f64 = 1.35;
const WALL_LIGHT_SOFT_EDGE: f64 = 0.7;
const WALL_LIGHT_TOUGHNESS: f64 = 1;
const SCONCE_BODY_RADIUS: f64 = 7;
const SCONCE_WIDTH: f64 = 16;
const SCONCE_HEIGHT: f64 = 12;

const BUNNY_WIDTH: f64 = 26;
const BUNNY_HEIGHT: f64 = 37;
const BUNNY_SPEED: f64 = 5;

const LAMP_COLOURS = StaticArray.fromArray<f64>([
    0.45, 1, 0.3,
    1, 0.12, 0.08,
    0.3, 0.6, 1,
    0.75, 0.3, 1,
    0.2, 1, 0.85,
]);
const WALL_LIGHT_COLOURS = StaticArray.fromArray<f64>([
    1, 0.62, 0.3,
    1, 0.8, 0.55,
    0.7, 0.85, 0.45,
    0.55, 0.7, 1,
]);

function placeTextureOnBox(id: i32, textureId: i32, z: u8, drawnWidth: f64, drawnHeight: f64): void {
    addSprite(id, textureId, z, -unchecked(width[id]) / 2, -unchecked(height[id]) / 2, drawnWidth, drawnHeight);
}

export function spawnPlayer(x: f64, y: f64): i32 {
    const player = createEntity(KIND_PLAYER, x, y, PLAYER_BOX, PLAYER_BOX);
    addMovement(player, PLAYER_SPEED, 1);
    addCollision(player, SHAPE_CIRCLE, BODY_RADIUS, LAYER_PLAYER, LAYER_ENEMY | LAYER_PROP);
    addShadow(player, BODY_RADIUS);
    placeTextureOnBox(player, TEXTURE_PLAYER, Z_FOREGROUND, PLAYER_DRAWN_WIDTH, PLAYER_DRAWN_HEIGHT);
    addLight(player, player, VIEW_DISTANCE, 1);
    setLightColour(player, 0, 0, 0);
    unchecked(isSight[player] = true);
    addAnimation(player, ANIMATION_PLAYER_FIRING);
    startAnimation(player, ANIMATION_PLAYER_FIRING);
    addHealth(player, PLAYER_HEALTH, ZOMBIE_BITE);
    return player;
}

export function spawnTorch(player: i32): i32 {
    const torch = createEntity(KIND_TORCH, 0, 0, 0, 0);
    addLight(torch, player, TORCH_RADIUS, TORCH_BRIGHTNESS);
    setLightColour(torch, 1, 0.84, 0.5);
    unchecked(fade[torch] = TORCH_FADE);
    setCone(torch, TORCH_HALF_ANGLE, TORCH_HALF_ANGLE);
    addFlicker(torch, TORCH_BRIGHTNESS, TORCH_FLICKER_SEED);
    return torch;
}

export function spawnGun(): i32 {
    const gun = createEntity(KIND_GUN, 0, 0, GUN_LENGTH, GUN_THICKNESS);
    placeTextureOnBox(gun, NO_TEXTURE, Z_FOREGROUND_ITEM, GUN_LENGTH, GUN_THICKNESS);
    return gun;
}

export function spawnMuzzleFlash(holder: i32): i32 {
    const flash = createEntity(KIND_MUZZLE_FLASH, 0, 0, FLASH_GLOW_SIZE, FLASH_GLOW_SIZE);
    placeTextureOnBox(flash, TEXTURE_FLASH_GLOW, Z_FOREGROUND_GLOW, FLASH_GLOW_SIZE, FLASH_GLOW_SIZE);
    unchecked(isAdditive[flash] = true);
    addLight(flash, holder, FLASH_LIGHT_RADIUS, 0);
    unchecked(glow[flash] = FLASH_LIGHT_GLOW);
    setLightColour(flash, 1, 0.92, 0.78);
    setGlowColour(flash, 1, 0.6, 0.25);
    addMuzzleFlash(flash, FLASH_PEAK_BRIGHTNESS, GUN_LENGTH / 2);
    setEnabled(flash, SPRITE, false);
    unchecked(opacity[flash] = 0);
    return flash;
}

export function spawnBullet(x: f64, y: f64, direction: f64): i32 {
    const bullet = createEntity(KIND_BULLET, x, y, BULLET_LENGTH, BULLET_THICKNESS);
    if (bullet === NO_ENTITY) return NO_ENTITY;
    unchecked(facing[bullet] = direction);
    placeTextureOnBox(bullet, NO_TEXTURE, Z_FOREGROUND_ITEM, BULLET_LENGTH, BULLET_THICKNESS);
    addCollision(bullet, SHAPE_POINT, 0, LAYER_PROJECTILE, LAYER_ENEMY | LAYER_PROP);
    addMovement(bullet, BULLET_SPEED, 0);
    addDamage(bullet, BULLET_DAMAGE, 0, PLAYER_SHOT);
    return bullet;
}

export function spawnZombie(x: f64, y: f64, random: Random): i32 {
    const zombie = createEntity(KIND_ZOMBIE, x, y, PLAYER_BOX, PLAYER_BOX);
    if (zombie === NO_ENTITY) return NO_ENTITY;
    const speedWhenChasing = <f64>random.int(MIN_CHASE_SPEED, MAX_CHASE_SPEED);
    addAI(zombie, speedWhenChasing, random.nextSeed());
    unchecked(facing[zombie] = random.next() * FULL_TURN);
    addMovement(zombie, speedWhenChasing, 1);
    addCollision(zombie, SHAPE_CIRCLE, BODY_RADIUS, LAYER_ENEMY, LAYER_PLAYER | LAYER_ENEMY | LAYER_PROJECTILE | LAYER_PROP);
    addShadow(zombie, BODY_RADIUS);
    placeTextureOnBox(zombie, TEXTURE_ZOMBIE, Z_ENEMY, ZOMBIE_DRAWN_WIDTH, ZOMBIE_DRAWN_HEIGHT);
    unchecked(emissive[zombie] = TEXTURE_ZOMBIE_EYES);
    unchecked(isHiddenOutOfSight[zombie] = true);
    addAnimation(zombie, ANIMATION_ZOMBIE_SHAMBLE);
    startAnimation(zombie, ANIMATION_ZOMBIE_SHAMBLE);
    addHealth(zombie, ZOMBIE_HEALTH, PLAYER_SHOT);
    addDamage(zombie, BITE_DAMAGE, BITE_COOLDOWN, ZOMBIE_BITE);
    return zombie;
}

export function spawnDeadZombie(x: f64, y: f64, direction: f64): i32 {
    const body = createEntity(KIND_DEAD_ZOMBIE, x, y, DEATH_DRAWN_SIZE, DEATH_DRAWN_SIZE);
    if (body === NO_ENTITY) return NO_ENTITY;
    unchecked(facing[body] = direction);
    placeTextureOnBox(body, TEXTURE_ZOMBIE_DEATH, Z_BACKGROUND, DEATH_DRAWN_SIZE, DEATH_DRAWN_SIZE);
    addAnimation(body, ANIMATION_ZOMBIE_DYING);
    startAnimation(body, ANIMATION_ZOMBIE_DYING);
    return body;
}

function colourIndex(tintRoll: f64, count: i32): i32 {
    return min(<i32>Math.floor(tintRoll * <f64>count), count - 1);
}

export function spawnLamp(x: f64, y: f64, tintRoll: f64, broken: bool): i32 {
    const lamp = createEntity(KIND_LAMP, x, y, LAMP_SIZE, LAMP_SIZE);
    if (lamp === NO_ENTITY) return NO_ENTITY;
    const colour = colourIndex(tintRoll, LAMP_COLOUR_COUNT);
    placeTextureOnBox(lamp, TEXTURE_LAMP_LIT + colour, Z_PROP, LAMP_SIZE, LAMP_SIZE);
    addLight(lamp, lamp, LAMP_RADIUS, 1);
    unchecked(glow[lamp] = LAMP_GLOW);
    setLightColour(lamp, unchecked(LAMP_COLOURS[colour * 3]), unchecked(LAMP_COLOURS[colour * 3 + 1]), unchecked(LAMP_COLOURS[colour * 3 + 2]));
    addMovement(lamp, 0, 1);
    addCollision(lamp, SHAPE_CIRCLE, LAMP_BODY_RADIUS, LAYER_PROP, LAYER_PLAYER | LAYER_ENEMY | LAYER_PROJECTILE | LAYER_PROP);
    addShadow(lamp, LAMP_BODY_RADIUS);
    addHealth(lamp, broken ? 0 : LAMP_TOUGHNESS, PLAYER_SHOT);
    addLamp(lamp, 1);
    switchOnLamp(lamp, TEXTURE_LAMP_LIT + colour, TEXTURE_LAMP_BROKEN + colour, tintRoll * LAMP_SEED_SCALE, broken);
    return lamp;
}

export function spawnWallLight(x: f64, y: f64, direction: f64, tintRoll: f64, broken: bool): i32 {
    const wallLight = createEntity(KIND_WALL_LIGHT, x, y, SCONCE_WIDTH, SCONCE_HEIGHT);
    if (wallLight === NO_ENTITY) return NO_ENTITY;
    unchecked(facing[wallLight] = direction);
    const colour = colourIndex(tintRoll, WALL_LIGHT_COLOUR_COUNT);
    placeTextureOnBox(wallLight, TEXTURE_WALL_LIGHT_LIT + colour, Z_PROP, SCONCE_WIDTH, SCONCE_HEIGHT);
    addLight(wallLight, wallLight, WALL_LIGHT_RADIUS, WALL_LIGHT_BRIGHTNESS);
    unchecked(fade[wallLight] = WALL_LIGHT_FADE);
    setCone(wallLight, WALL_LIGHT_HALF_ANGLE, WALL_LIGHT_SOFT_EDGE);
    setLightColour(wallLight, unchecked(WALL_LIGHT_COLOURS[colour * 3]), unchecked(WALL_LIGHT_COLOURS[colour * 3 + 1]), unchecked(WALL_LIGHT_COLOURS[colour * 3 + 2]));
    addCollision(wallLight, SHAPE_CIRCLE, SCONCE_BODY_RADIUS, LAYER_PROP, LAYER_PROJECTILE);
    addHealth(wallLight, broken ? 0 : WALL_LIGHT_TOUGHNESS, PLAYER_SHOT);
    addLamp(wallLight, WALL_LIGHT_BRIGHTNESS);
    switchOnLamp(wallLight, TEXTURE_WALL_LIGHT_LIT + colour, TEXTURE_WALL_LIGHT_BROKEN + colour, (x + y) % LAMP_SEED_SCALE, broken);
    return wallLight;
}

function switchOnLamp(id: i32, lit: i32, broken: i32, seed: f64, isBroken: bool): void {
    unchecked(litTexture[id] = lit);
    unchecked(brokenTexture[id] = broken);
    unchecked(lampSeed[id] = seed);
    unchecked(lampBroken[id] = isBroken);
    unchecked(sinceBroken[id] = isBroken ? SPUTTER_DURATION : 0);
    unchecked(texture[id] = isBroken ? broken : lit);
    setHealth(id, isBroken ? 0 : 1);
}

export function spawnDoor(cx: i32, cy: i32, side: i32, start: i32, tilesWide: i32, isOpen: bool): i32 {
    const isTopDoor = side === DOOR_SIDE_TOP;
    const firstTileX = cx * CHUNK_TILES + (isTopDoor ? start : 0);
    const firstTileY = cy * CHUNK_TILES + (isTopDoor ? 0 : start);
    const doorWidth = <f64>(isTopDoor ? tilesWide : 1) * TILE_SIZE;
    const doorHeight = <f64>(isTopDoor ? 1 : tilesWide) * TILE_SIZE;
    const door = createEntity(KIND_DOOR, <f64>firstTileX * TILE_SIZE + doorWidth / 2, <f64>firstTileY * TILE_SIZE + doorHeight / 2, doorWidth, doorHeight);
    if (door === NO_ENTITY) return NO_ENTITY;
    placeTextureOnBox(door, doorTexture(side, tilesWide, isOpen), Z_BACKGROUND, doorWidth, doorHeight);
    addDoor(door);
    addComponents(door, INTERACTABLE);
    unchecked(doorSide[door] = side);
    unchecked(doorTileX[door] = firstTileX);
    unchecked(doorTileY[door] = firstTileY);
    unchecked(doorTiles[door] = tilesWide);
    unchecked(openTexture[door] = doorTexture(side, tilesWide, true));
    unchecked(closedTexture[door] = doorTexture(side, tilesWide, false));
    return door;
}

export function spawnBunny(x: f64, y: f64): i32 {
    const bunny = createEntity(KIND_BUNNY, x, y, BUNNY_WIDTH, BUNNY_HEIGHT);
    if (bunny === NO_ENTITY) return NO_ENTITY;
    placeTextureOnBox(bunny, TEXTURE_BUNNY, Z_FOREGROUND, BUNNY_WIDTH, BUNNY_HEIGHT);
    addMovement(bunny, BUNNY_SPEED, 0);
    addCollision(bunny, SHAPE_BOX, 0, LAYER_DEFAULT, COLLIDES_WITH_EVERYTHING);
    return bunny;
}
