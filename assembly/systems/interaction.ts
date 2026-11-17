import { TILE_SIZE } from '../world/constants';
import { INTERACTABLE, NO_ENTITY, entityBound, height, isOn, posX, posY, width } from '../entities/store';
import { distanceToBox } from './overlap';
import { toggleDoor } from './doors';

const REACH: f64 = TILE_SIZE;

let onToggled: (door: i32) => void = ignoreToggle;

function ignoreToggle(door: i32): void {}

export function setDoorToggleHandler(handler: (door: i32) => void): void {
    onToggled = handler;
}

export function nearestInteractable(actor: i32): i32 {
    if (actor === NO_ENTITY) return NO_ENTITY;
    const x = unchecked(posX[actor]), y = unchecked(posY[actor]);
    let nearest = NO_ENTITY;
    let nearestDistance = REACH;
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!isOn(id, INTERACTABLE)) continue;
        const distance = distanceToBox(unchecked(posX[id]), unchecked(posY[id]), unchecked(width[id]) / 2, unchecked(height[id]) / 2, x, y);
        if (distance <= nearestDistance) {
            nearestDistance = distance;
            nearest = id;
        }
    }
    return nearest;
}

export function interact(actor: i32, wantsToInteract: bool): i32 {
    const target = nearestInteractable(actor);
    if (wantsToInteract && target !== NO_ENTITY) {
        toggleDoor(target, actor);
        onToggled(target);
    }
    return target;
}
