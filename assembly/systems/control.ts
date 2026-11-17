import { MOVEMENT, NO_ENTITY, facing, isOn, posX, posY } from '../entities/store';
import { moveX, moveY } from '../entities/components';
import { spawnBullet } from '../entities/factories';
import { INPUT_AIM_X, INPUT_AIM_Y, INPUT_FIRE, INPUT_INTERACT, INPUT_MOVE_X, INPUT_MOVE_Y, input, isHeld } from '../game/input';
import { game } from '../game/state';
import { playAnimation } from '../render/animations';
import { triggerMuzzleFlash } from './lights';

const GUN_COOLDOWN: f64 = 1.5;
const GUN_PLACEMENT_X: f64 = 32;
const MIN_VISIBLE_AIM_DISTANCE: f64 = 10;

let gunCooldown: f64 = 0;
let wasHoldingInteract: bool = false;
let wantsToInteract: bool = false;

export let pointerX: f64 = 0;
export let pointerY: f64 = 0;
export let isPointerShown: bool = false;

export function resetControl(): void {
    gunCooldown = 0;
    wasHoldingInteract = false;
    wantsToInteract = false;
}

export function wantsInteraction(): bool {
    return wantsToInteract;
}

export function controlEntity(): void {
    const controlled = game.controlled;
    if (controlled === NO_ENTITY) return;
    if (isOn(controlled, MOVEMENT)) {
        unchecked(moveX[controlled] = input[INPUT_MOVE_X]);
        unchecked(moveY[controlled] = input[INPUT_MOVE_Y]);
    }
    const aimX = unchecked(input[INPUT_AIM_X]), aimY = unchecked(input[INPUT_AIM_Y]);
    if (aimX !== 0 || aimY !== 0) {
        unchecked(facing[controlled] = Math.atan2(aimY, aimX));
    }
    if (isHeld(INPUT_FIRE) && controlled === game.player) {
        fireGun();
    }
    const isHoldingInteract = isHeld(INPUT_INTERACT);
    wantsToInteract = isHoldingInteract && !wasHoldingInteract;
    wasHoldingInteract = isHoldingInteract;
}

function fireGun(): void {
    const gun = game.gun;
    if (gun === NO_ENTITY || gunCooldown > 0) return;
    spawnBullet(unchecked(posX[gun]), unchecked(posY[gun]), unchecked(facing[gun]));
    gunCooldown = GUN_COOLDOWN;
    playAnimation(game.player);
    if (game.muzzleFlash !== NO_ENTITY) {
        triggerMuzzleFlash(game.muzzleFlash, gun);
    }
}

export function coolDownGun(dt: f64): void {
    if (gunCooldown > 0) {
        gunCooldown -= dt;
    }
}

export function holdGun(): void {
    const gun = game.gun, holder = game.player;
    if (gun === NO_ENTITY || holder === NO_ENTITY) return;
    const direction = unchecked(facing[holder]);
    unchecked(facing[gun] = direction);
    unchecked(posX[gun] = posX[holder] + GUN_PLACEMENT_X * Math.cos(direction));
    unchecked(posY[gun] = posY[holder] + GUN_PLACEMENT_X * Math.sin(direction));
}

export function placePointer(): void {
    const aimX = unchecked(input[INPUT_AIM_X]), aimY = unchecked(input[INPUT_AIM_Y]);
    const anchor = game.player;
    pointerX = (anchor === NO_ENTITY ? 0 : unchecked(posX[anchor])) + aimX;
    pointerY = (anchor === NO_ENTITY ? 0 : unchecked(posY[anchor])) + aimY;
    isPointerShown = Math.abs(aimX) > MIN_VISIBLE_AIM_DISTANCE || Math.abs(aimY) > MIN_VISIBLE_AIM_DISTANCE;
}
