import { TILE_SIZE } from '../world/constants';
import { hasClearLine } from '../world/raycast';
import { pickRandomOpenFloorNear, pickedX, pickedY } from '../world/openFloor';
import { Random } from '../world/random';
import { AI, MOVEMENT, NO_ENTITY, entityBound, facing, isOn, posX, posY } from '../entities/store';
import {
    canSeePlayer, chaseSpeed, goalTime, hasWanderTarget, isSearching, lastSeenX, lastSeenY, moveSpeed, moveX, moveY, thinkSeed, wanderX, wanderY,
} from '../entities/components';
import { VIEW_DISTANCE } from '../entities/factories';

export const FIELD_OF_VIEW_HALF_ANGLE: f64 = Math.PI / 3;
const COS_FIELD_OF_VIEW_HALF_ANGLE: f64 = Math.cos(FIELD_OF_VIEW_HALF_ANGLE);
export const WANDER_SPEED: f64 = 3;
const WANDER_RADIUS: f64 = TILE_SIZE * 5;
const ARRIVAL_DISTANCE: f64 = 20;
const MAX_WANDER_TIME: f64 = 60;
export const MAX_SEARCH_TIME: f64 = 50;
const THINKS_PER_FRAME: i32 = 8;

const thinking = new Random();
let nextToThink: i32 = 0;

export function resetThinking(): void {
    nextToThink = 0;
}

export function steerZombies(player: i32, dt: f64): void {
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!isOn(id, AI) || !isOn(id, MOVEMENT)) continue;
        steer(id, player, dt);
    }
}

function steer(id: i32, player: i32, dt: f64): void {
    unchecked(goalTime[id] += dt);
    const isChasing = unchecked(canSeePlayer[id]) || unchecked(isSearching[id]);
    unchecked(moveSpeed[id] = isChasing ? chaseSpeed[id] : WANDER_SPEED);
    let targetX: f64, targetY: f64;
    if (unchecked(canSeePlayer[id]) && player !== NO_ENTITY) {
        targetX = unchecked(posX[player]);
        targetY = unchecked(posY[player]);
    } else if (unchecked(isSearching[id])) {
        targetX = unchecked(lastSeenX[id]);
        targetY = unchecked(lastSeenY[id]);
    } else if (unchecked(hasWanderTarget[id])) {
        targetX = unchecked(wanderX[id]);
        targetY = unchecked(wanderY[id]);
    } else {
        unchecked(moveX[id] = 0);
        unchecked(moveY[id] = 0);
        return;
    }
    const dx = targetX - unchecked(posX[id]), dy = targetY - unchecked(posY[id]);
    unchecked(facing[id] = Math.atan2(dy, dx));
    unchecked(moveX[id] = dx);
    unchecked(moveY[id] = dy);
}

export function thinkInTurn(player: i32): void {
    const bound = entityBound();
    if (bound === 0) return;
    let thinks = 0;
    for (let visited = 0; visited < bound && thinks < THINKS_PER_FRAME; visited++) {
        if (nextToThink >= bound) nextToThink = 0;
        const id = nextToThink++;
        if (isOn(id, AI)) {
            think(id, player);
            thinks++;
        }
    }
}

export function think(id: i32, player: i32): void {
    const sees = seesPlayer(id, player);
    unchecked(canSeePlayer[id] = sees);
    if (sees) {
        unchecked(lastSeenX[id] = posX[player]);
        unchecked(lastSeenY[id] = posY[player]);
        unchecked(isSearching[id] = true);
        unchecked(goalTime[id] = 0);
        return;
    }

    if (unchecked(isSearching[id])) {
        if (!hasReached(id, unchecked(lastSeenX[id]), unchecked(lastSeenY[id])) && unchecked(goalTime[id]) <= MAX_SEARCH_TIME) return;
        unchecked(isSearching[id] = false);
        unchecked(hasWanderTarget[id] = false);
    }

    if (needsNewWanderTarget(id)) {
        thinking.seed(unchecked(thinkSeed[id]));
        const found = pickRandomOpenFloorNear(unchecked(posX[id]), unchecked(posY[id]), WANDER_RADIUS, thinking);
        unchecked(thinkSeed[id] = thinking.state);
        unchecked(hasWanderTarget[id] = found);
        if (found) {
            unchecked(wanderX[id] = pickedX);
            unchecked(wanderY[id] = pickedY);
        }
        unchecked(goalTime[id] = 0);
    }
}

function seesPlayer(id: i32, player: i32): bool {
    if (player === NO_ENTITY) return false;
    const zombieX = unchecked(posX[id]), zombieY = unchecked(posY[id]);
    const toPlayerX = unchecked(posX[player]) - zombieX, toPlayerY = unchecked(posY[player]) - zombieY;
    const distance = Math.hypot(toPlayerX, toPlayerY);
    if (distance > VIEW_DISTANCE) return false;
    const direction = unchecked(facing[id]);
    const distanceAlongFacing = toPlayerX * Math.cos(direction) + toPlayerY * Math.sin(direction);
    if (distanceAlongFacing < distance * COS_FIELD_OF_VIEW_HALF_ANGLE) return false;
    return hasClearLine(zombieX, zombieY, unchecked(posX[player]), unchecked(posY[player]));
}

function hasReached(id: i32, x: f64, y: f64): bool {
    return Math.hypot(x - unchecked(posX[id]), y - unchecked(posY[id])) < ARRIVAL_DISTANCE;
}

function needsNewWanderTarget(id: i32): bool {
    if (!unchecked(hasWanderTarget[id]) || unchecked(goalTime[id]) > MAX_WANDER_TIME) return true;
    return hasReached(id, unchecked(wanderX[id]), unchecked(wanderY[id]));
}
