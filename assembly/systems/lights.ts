import { FLICKER, LAMP, LIGHT, MUZZLE_FLASH, SPRITE, NO_ENTITY, entityBound, facing, isOn, posX, posY, setEnabled } from '../entities/store';
import {
    flashPeak, flashReach, flickerBrightness, flickerSeed, flickerTime, hasCone, coneHalfAngle, intensity, isSight, lampBrightness, lampBroken,
    lampSeed, lampTime, lightAnchor, lightRadius, lightSlot, opacity, sinceBroken, sinceFired, anchorX, anchorY, texture, brokenTexture,
} from '../entities/components';
import { SPUTTER_DURATION } from '../entities/factories';
import { isInCurrentOrUpcomingView } from '../game/camera';
import { refreshLitArea } from '../lighting/lightField';

export const MAX_LIGHTS: i32 = 96;
const FLASH_LIGHT_DURATION: f64 = 1.2;

const STEADY: f64 = 0.9;
const HUM: f64 = 0.06;
const HUM_SPEED: f64 = 2.3;
const FLUTTER: f64 = 0.04;
const FLUTTER_SPEED: f64 = 11.7;
const DROPOUT_SPEED: f64 = 0.11;
const DROPOUT_THRESHOLD: f64 = 0.995;
const DROPOUT_DIM: f64 = 0.35;
const STUTTER_SPEED: f64 = 40;
const SEED_PHASE_SPREAD: f64 = 7;
const SPUTTER_SPEED: f64 = 9;
const SPUTTER_ON: f64 = 0.5;
const SPUTTER_DIM: f64 = 0.2;

export const frameLights = new StaticArray<i32>(MAX_LIGHTS);
let frameLightCount: i32 = 0;

export function lightCount(): i32 {
    return frameLightCount;
}

export function flickerAt(time: f64, seed: f64): f64 {
    const isDroppingOut = Math.sin(time * DROPOUT_SPEED + seed * SEED_PHASE_SPREAD) > DROPOUT_THRESHOLD;
    if (isDroppingOut) {
        return DROPOUT_DIM + DROPOUT_DIM * Math.abs(Math.sin(time * STUTTER_SPEED));
    }
    return STEADY + HUM * Math.sin(time * HUM_SPEED + seed) + FLUTTER * Math.sin(time * FLUTTER_SPEED + seed * 3);
}

export function brokenLampSputter(timeSinceBroken: f64, time: f64, seed: f64): f64 {
    const remaining = Math.max(0, 1 - timeSinceBroken / SPUTTER_DURATION);
    const spark = Math.abs(Math.sin(time * SPUTTER_SPEED + seed)) > SPUTTER_ON ? 1 : SPUTTER_DIM;
    return remaining * remaining * spark;
}

export function flickerLights(dt: f64): void {
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (isOn(id, FLICKER)) {
            unchecked(flickerTime[id] += dt);
            unchecked(intensity[id] = flickerBrightness[id] * flickerAt(flickerTime[id], flickerSeed[id]));
        }
        if (isOn(id, LAMP)) {
            updateLamp(id, dt);
        }
    }
}

function updateLamp(id: i32, dt: f64): void {
    unchecked(lampTime[id] += dt);
    if (unchecked(lampBroken[id])) {
        unchecked(sinceBroken[id] += dt);
    }
    showLamp(id);
}

export function showLamp(id: i32): void {
    const flicker = unchecked(lampBroken[id])
        ? brokenLampSputter(unchecked(sinceBroken[id]), unchecked(lampTime[id]), unchecked(lampSeed[id]))
        : flickerAt(unchecked(lampTime[id]), unchecked(lampSeed[id]));
    unchecked(intensity[id] = lampBrightness[id] * flicker);
}

export function breakLamp(id: i32): void {
    if (unchecked(lampBroken[id])) return;
    unchecked(lampBroken[id] = true);
    unchecked(sinceBroken[id] = 0);
    unchecked(texture[id] = brokenTexture[id]);
    showLamp(id);
}

export function triggerMuzzleFlash(flash: i32, muzzle: i32): void {
    unchecked(sinceFired[flash] = 0);
    showFlash(flash, muzzle);
}

export function fadeMuzzleFlash(flash: i32, muzzle: i32, dt: f64): void {
    if (flash === NO_ENTITY || !isOn(flash, MUZZLE_FLASH)) return;
    if (unchecked(sinceFired[flash]) >= FLASH_LIGHT_DURATION) return;
    unchecked(sinceFired[flash] += dt);
    showFlash(flash, muzzle);
}

export function showFlash(flash: i32, muzzle: i32): void {
    const remaining = Math.max(0, 1 - unchecked(sinceFired[flash]) / FLASH_LIGHT_DURATION);
    const brightness = remaining * remaining;
    unchecked(intensity[flash] = brightness * flashPeak[flash]);
    setEnabled(flash, SPRITE, brightness > 0);
    unchecked(opacity[flash] = brightness);
    if (brightness > 0 && muzzle !== NO_ENTITY) {
        const direction = unchecked(facing[muzzle]);
        unchecked(posX[flash] = posX[muzzle] + Math.cos(direction) * flashReach[flash]);
        unchecked(posY[flash] = posY[muzzle] + Math.sin(direction) * flashReach[flash]);
    }
}

export function isLit(id: i32): bool {
    return isOn(id, LIGHT) && unchecked(intensity[id]) > 0;
}

export function gatherLights(): void {
    frameLightCount = 0;
    const bound = entityBound();
    for (let id = 0; id < bound && frameLightCount < MAX_LIGHTS; id++) {
        if (!isLit(id)) continue;
        if (!isInCurrentOrUpcomingView(anchorX(id), anchorY(id), unchecked(lightRadius[id]))) continue;
        unchecked(frameLights[frameLightCount++] = id);
    }
}

export function lightAim(id: i32): f64 {
    return unchecked(facing[lightAnchor[id]]);
}

export function refreshLitAreas(): void {
    for (let i = 0; i < frameLightCount; i++) {
        const id = unchecked(frameLights[i]);
        refreshLitArea(unchecked(lightSlot[id]), anchorX(id), anchorY(id), unchecked(lightRadius[id]),
            unchecked(hasCone[id]), lightAim(id), unchecked(coneHalfAngle[id]), unchecked(isSight[id]));
    }
}
