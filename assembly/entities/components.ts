import {
    AI, ANIMATION, COLLISION, DAMAGE, DOOR, FLICKER, HEALTH, LAMP, LIGHT, MAX_ENTITIES, MOVEMENT, MUZZLE_FLASH, SHADOW, SPRITE,
    addComponents, has, posX, posY, setRemovalHook,
} from './store';
import { claimLightSlot, releaseLightSlot } from '../lighting/lightField';

export const LAYER_DEFAULT: u8 = 1;
export const LAYER_PLAYER: u8 = 2;
export const LAYER_ENEMY: u8 = 4;
export const LAYER_PROJECTILE: u8 = 8;
export const LAYER_PROP: u8 = 16;
export const COLLIDES_WITH_EVERYTHING: u8 = 0xff;

export const SHAPE_CIRCLE: u8 = 0;
export const SHAPE_BOX: u8 = 1;
export const SHAPE_POINT: u8 = 2;

export const ZOMBIE_BITE: u8 = 1;
export const PLAYER_SHOT: u8 = 2;

export const Z_BACKGROUND: u8 = 0;
export const Z_PROP: u8 = 5;
export const Z_ENEMY: u8 = 9;
export const Z_FOREGROUND: u8 = 10;
export const Z_FOREGROUND_ITEM: u8 = 11;
export const Z_FOREGROUND_GLOW: u8 = 12;
export const Z_LAYERS = StaticArray.fromArray<u8>([Z_BACKGROUND, Z_PROP, Z_ENEMY, Z_FOREGROUND, Z_FOREGROUND_ITEM, Z_FOREGROUND_GLOW]);

export const NO_TEXTURE: i32 = -1;

export const moveSpeed = new StaticArray<f64>(MAX_ENTITIES);
export const moveFriction = new StaticArray<f64>(MAX_ENTITIES);
export const moveX = new StaticArray<f64>(MAX_ENTITIES);
export const moveY = new StaticArray<f64>(MAX_ENTITIES);
export const stepStartX = new StaticArray<f64>(MAX_ENTITIES);
export const stepStartY = new StaticArray<f64>(MAX_ENTITIES);

export const layer = new StaticArray<u8>(MAX_ENTITIES);
export const collidesWith = new StaticArray<u8>(MAX_ENTITIES);
export const shape = new StaticArray<u8>(MAX_ENTITIES);
export const bodyRadius = new StaticArray<f64>(MAX_ENTITIES);
export const touching = new StaticArray<bool>(MAX_ENTITIES);

export const health = new StaticArray<f64>(MAX_ENTITIES);
export const isDead = new StaticArray<bool>(MAX_ENTITIES);
export const hurtBy = new StaticArray<u8>(MAX_ENTITIES);

export const damageValue = new StaticArray<f64>(MAX_ENTITIES);
export const damageCooldown = new StaticArray<f64>(MAX_ENTITIES);
export const damageRemaining = new StaticArray<f64>(MAX_ENTITIES);
export const deals = new StaticArray<u8>(MAX_ENTITIES);

export const lightSlot = new StaticArray<i32>(MAX_ENTITIES);
export const lightAnchor = new StaticArray<i32>(MAX_ENTITIES);
export const lightRadius = new StaticArray<f64>(MAX_ENTITIES);
export const intensity = new StaticArray<f64>(MAX_ENTITIES);
export const isSight = new StaticArray<bool>(MAX_ENTITIES);
export const glow = new StaticArray<f64>(MAX_ENTITIES);
export const colourR = new StaticArray<f64>(MAX_ENTITIES);
export const colourG = new StaticArray<f64>(MAX_ENTITIES);
export const colourB = new StaticArray<f64>(MAX_ENTITIES);
export const glowR = new StaticArray<f64>(MAX_ENTITIES);
export const glowG = new StaticArray<f64>(MAX_ENTITIES);
export const glowB = new StaticArray<f64>(MAX_ENTITIES);
export const hasCone = new StaticArray<bool>(MAX_ENTITIES);
export const coneHalfAngle = new StaticArray<f64>(MAX_ENTITIES);
export const coneSoftEdge = new StaticArray<f64>(MAX_ENTITIES);
export const fade = new StaticArray<f64>(MAX_ENTITIES);

export const texture = new StaticArray<i32>(MAX_ENTITIES);
export const emissive = new StaticArray<i32>(MAX_ENTITIES);
export const zIndex = new StaticArray<u8>(MAX_ENTITIES);
export const opacity = new StaticArray<f64>(MAX_ENTITIES);
export const isAdditive = new StaticArray<bool>(MAX_ENTITIES);
export const isHiddenOutOfSight = new StaticArray<bool>(MAX_ENTITIES);
export const drawLeft = new StaticArray<f64>(MAX_ENTITIES);
export const drawTop = new StaticArray<f64>(MAX_ENTITIES);
export const drawWidth = new StaticArray<f64>(MAX_ENTITIES);
export const drawHeight = new StaticArray<f64>(MAX_ENTITIES);
export const cropX = new StaticArray<f64>(MAX_ENTITIES);
export const cropY = new StaticArray<f64>(MAX_ENTITIES);
export const cropWidth = new StaticArray<f64>(MAX_ENTITIES);
export const cropHeight = new StaticArray<f64>(MAX_ENTITIES);

export const animation = new StaticArray<i32>(MAX_ENTITIES);
export const animationTime = new StaticArray<f64>(MAX_ENTITIES);
export const animationStep = new StaticArray<i32>(MAX_ENTITIES);

export const flickerBrightness = new StaticArray<f64>(MAX_ENTITIES);
export const flickerSeed = new StaticArray<f64>(MAX_ENTITIES);
export const flickerTime = new StaticArray<f64>(MAX_ENTITIES);

export const lampBroken = new StaticArray<bool>(MAX_ENTITIES);
export const lampBrightness = new StaticArray<f64>(MAX_ENTITIES);
export const lampSeed = new StaticArray<f64>(MAX_ENTITIES);
export const lampTime = new StaticArray<f64>(MAX_ENTITIES);
export const sinceBroken = new StaticArray<f64>(MAX_ENTITIES);
export const litTexture = new StaticArray<i32>(MAX_ENTITIES);
export const brokenTexture = new StaticArray<i32>(MAX_ENTITIES);

export const sinceFired = new StaticArray<f64>(MAX_ENTITIES);
export const flashPeak = new StaticArray<f64>(MAX_ENTITIES);
export const flashReach = new StaticArray<f64>(MAX_ENTITIES);

export const chaseSpeed = new StaticArray<f64>(MAX_ENTITIES);
export const canSeePlayer = new StaticArray<bool>(MAX_ENTITIES);
export const isSearching = new StaticArray<bool>(MAX_ENTITIES);
export const lastSeenX = new StaticArray<f64>(MAX_ENTITIES);
export const lastSeenY = new StaticArray<f64>(MAX_ENTITIES);
export const hasWanderTarget = new StaticArray<bool>(MAX_ENTITIES);
export const wanderX = new StaticArray<f64>(MAX_ENTITIES);
export const wanderY = new StaticArray<f64>(MAX_ENTITIES);
export const goalTime = new StaticArray<f64>(MAX_ENTITIES);
export const thinkSeed = new StaticArray<u32>(MAX_ENTITIES);

export const doorOpen = new StaticArray<bool>(MAX_ENTITIES);
export const doorSide = new StaticArray<i32>(MAX_ENTITIES);
export const doorTileX = new StaticArray<i32>(MAX_ENTITIES);
export const doorTileY = new StaticArray<i32>(MAX_ENTITIES);
export const doorTiles = new StaticArray<i32>(MAX_ENTITIES);
export const openTexture = new StaticArray<i32>(MAX_ENTITIES);
export const closedTexture = new StaticArray<i32>(MAX_ENTITIES);

export const shadowRadius = new StaticArray<f64>(MAX_ENTITIES);

setRemovalHook(releaseComponents);

function releaseComponents(id: i32): void {
    if (has(id, LIGHT)) {
        releaseLightSlot(unchecked(lightSlot[id]));
    }
}

export function addMovement(id: i32, speed: f64, friction: f64): void {
    addComponents(id, MOVEMENT);
    unchecked(moveSpeed[id] = speed);
    unchecked(moveFriction[id] = friction);
    unchecked(moveX[id] = 0);
    unchecked(moveY[id] = 0);
    clearPath(id);
}

export function clearPath(id: i32): void {
    unchecked(stepStartX[id] = posX[id]);
    unchecked(stepStartY[id] = posY[id]);
}

export function addCollision(id: i32, bodyShape: u8, radius: f64, bodyLayer: u8, mask: u8): void {
    addComponents(id, COLLISION);
    unchecked(shape[id] = bodyShape);
    unchecked(bodyRadius[id] = radius);
    unchecked(layer[id] = bodyLayer);
    unchecked(collidesWith[id] = mask);
    unchecked(touching[id] = false);
}

export function addHealth(id: i32, value: f64, vulnerableTo: u8): void {
    addComponents(id, HEALTH);
    unchecked(health[id] = value);
    unchecked(isDead[id] = false);
    unchecked(hurtBy[id] = vulnerableTo);
}

export function setHealth(id: i32, value: f64): void {
    unchecked(health[id] = value);
    unchecked(isDead[id] = false);
}

export function addDamage(id: i32, value: f64, cooldown: f64, dealsTo: u8): void {
    addComponents(id, DAMAGE);
    unchecked(damageValue[id] = value);
    unchecked(damageCooldown[id] = cooldown);
    unchecked(damageRemaining[id] = 0);
    unchecked(deals[id] = dealsTo);
}

export function addLight(id: i32, anchor: i32, radius: f64, brightness: f64): void {
    addComponents(id, LIGHT);
    unchecked(lightSlot[id] = claimLightSlot());
    unchecked(lightAnchor[id] = anchor);
    unchecked(lightRadius[id] = radius);
    unchecked(intensity[id] = brightness);
    unchecked(isSight[id] = false);
    unchecked(glow[id] = 0);
    setLightColour(id, 1, 1, 1);
    unchecked(hasCone[id] = false);
    unchecked(coneHalfAngle[id] = 0);
    unchecked(coneSoftEdge[id] = 0);
    unchecked(fade[id] = 1);
}

export function setLightColour(id: i32, r: f64, g: f64, b: f64): void {
    unchecked(colourR[id] = r);
    unchecked(colourG[id] = g);
    unchecked(colourB[id] = b);
    setGlowColour(id, r, g, b);
}

export function setGlowColour(id: i32, r: f64, g: f64, b: f64): void {
    unchecked(glowR[id] = r);
    unchecked(glowG[id] = g);
    unchecked(glowB[id] = b);
}

export function setCone(id: i32, halfAngle: f64, softEdge: f64): void {
    unchecked(hasCone[id] = true);
    unchecked(coneHalfAngle[id] = halfAngle);
    unchecked(coneSoftEdge[id] = softEdge);
}

export function addSprite(id: i32, textureId: i32, z: u8, left: f64, top: f64, drawnWidth: f64, drawnHeight: f64): void {
    addComponents(id, SPRITE);
    unchecked(texture[id] = textureId);
    unchecked(emissive[id] = NO_TEXTURE);
    unchecked(zIndex[id] = z);
    unchecked(opacity[id] = 1);
    unchecked(isAdditive[id] = false);
    unchecked(isHiddenOutOfSight[id] = false);
    unchecked(drawLeft[id] = left);
    unchecked(drawTop[id] = top);
    unchecked(drawWidth[id] = drawnWidth);
    unchecked(drawHeight[id] = drawnHeight);
    setCrop(id, 0, 0, 0, 0);
}

export function setCrop(id: i32, x: f64, y: f64, cropW: f64, cropH: f64): void {
    unchecked(cropX[id] = x);
    unchecked(cropY[id] = y);
    unchecked(cropWidth[id] = cropW);
    unchecked(cropHeight[id] = cropH);
}

export function addShadow(id: i32, radius: f64): void {
    addComponents(id, SHADOW);
    unchecked(shadowRadius[id] = radius);
}

export function addFlicker(id: i32, brightness: f64, seed: f64): void {
    addComponents(id, FLICKER);
    unchecked(flickerBrightness[id] = brightness);
    unchecked(flickerSeed[id] = seed);
    unchecked(flickerTime[id] = 0);
}

export function addLamp(id: i32, brightness: f64): void {
    addComponents(id, LAMP);
    unchecked(lampBroken[id] = false);
    unchecked(lampBrightness[id] = brightness);
    unchecked(lampSeed[id] = 0);
    unchecked(lampTime[id] = 0);
    unchecked(sinceBroken[id] = 0);
}

export function addMuzzleFlash(id: i32, peak: f64, reach: f64): void {
    addComponents(id, MUZZLE_FLASH);
    unchecked(sinceFired[id] = Infinity);
    unchecked(flashPeak[id] = peak);
    unchecked(flashReach[id] = reach);
}

export function addAnimation(id: i32, animationId: i32): void {
    addComponents(id, ANIMATION);
    unchecked(animation[id] = animationId);
}

export function addAI(id: i32, speedWhenChasing: f64, seed: u32): void {
    addComponents(id, AI);
    unchecked(chaseSpeed[id] = speedWhenChasing);
    unchecked(canSeePlayer[id] = false);
    unchecked(isSearching[id] = false);
    unchecked(hasWanderTarget[id] = false);
    unchecked(goalTime[id] = 0);
    unchecked(thinkSeed[id] = seed);
}

export function addDoor(id: i32): void {
    addComponents(id, DOOR);
    unchecked(doorOpen[id] = false);
}

export function anchorX(id: i32): f64 {
    return unchecked(posX[lightAnchor[id]]);
}

export function anchorY(id: i32): f64 {
    return unchecked(posY[lightAnchor[id]]);
}
