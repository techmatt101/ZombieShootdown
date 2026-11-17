import { TILE_SIZE, tileOf } from '../world/constants';
import { isSolidTile } from '../world/tileMap';
import { castRay } from '../world/raycast';
import { COLLISION, MAX_ENTITIES, MOVEMENT, entityBound, height, isOn, posX, posY, removeLater, width } from '../entities/store';
import { SHAPE_BOX, SHAPE_CIRCLE, SHAPE_POINT, bodyRadius, collidesWith, layer, shape, stepStartX, stepStartY, touching } from '../entities/components';
import { NO_HIT, pushX, pushY, reversePush, segmentBoxEntry, segmentCircleEntry, separateBoxes, separateCircleFromBox, separateCircles } from './overlap';
import { clearHash, found, insert, query } from './spatialHash';
import { exchangeDamage } from './damage';

const HALF_TILE: f64 = TILE_SIZE / 2;
const HALF: f64 = 0.5;

const bodies = new StaticArray<i32>(MAX_ENTITIES);
const projectiles = new StaticArray<i32>(MAX_ENTITIES);
let bodyCount: i32 = 0;
let projectileCount: i32 = 0;
let pairs: i32 = 0;
let hasWorld: bool = true;

export function setWorldCollisions(isOn: bool): void {
    hasWorld = isOn;
}

export function pairsTested(): i32 {
    return pairs;
}

export function halfWidthOf(id: i32): f64 {
    return unchecked(shape[id]) === SHAPE_BOX ? unchecked(width[id]) / 2 : unchecked(bodyRadius[id]);
}

export function halfHeightOf(id: i32): f64 {
    return unchecked(shape[id]) === SHAPE_BOX ? unchecked(height[id]) / 2 : unchecked(bodyRadius[id]);
}

function canCollide(a: i32, b: i32): bool {
    return (unchecked(collidesWith[a]) & unchecked(layer[b])) !== 0 && (unchecked(collidesWith[b]) & unchecked(layer[a])) !== 0;
}

export function collide(): void {
    pairs = 0;
    sortActiveBodies();
    for (let i = 0; i < bodyCount; i++) {
        const id = unchecked(bodies[i]);
        if (isOn(id, COLLISION)) collideWithNearbyBodies(id);
    }
    if (hasWorld) {
        for (let i = 0; i < bodyCount; i++) {
            const id = unchecked(bodies[i]);
            if (isOn(id, MOVEMENT) && isOn(id, COLLISION)) collideWithTiles(id);
        }
    }
    for (let i = 0; i < projectileCount; i++) {
        const id = unchecked(projectiles[i]);
        if (isOn(id, COLLISION)) sweepProjectile(id);
    }
}

function sortActiveBodies(): void {
    clearHash();
    bodyCount = 0;
    projectileCount = 0;
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!isOn(id, COLLISION)) continue;
        unchecked(touching[id] = false);
        if (unchecked(shape[id]) === SHAPE_POINT) {
            unchecked(projectiles[projectileCount++] = id);
            continue;
        }
        unchecked(bodies[bodyCount++] = id);
        const x = unchecked(posX[id]), y = unchecked(posY[id]);
        const halfWidth = halfWidthOf(id), halfHeight = halfHeightOf(id);
        insert(id, x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight);
    }
}

function collideWithNearbyBodies(id: i32): void {
    const x = unchecked(posX[id]), y = unchecked(posY[id]);
    const halfWidth = halfWidthOf(id), halfHeight = halfHeightOf(id);
    const count = query(x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight);
    for (let i = 0; i < count; i++) {
        const other = unchecked(found[i]);
        if (other <= id || !isOn(id, COLLISION) || !isOn(other, COLLISION) || !canCollide(id, other)) continue;
        pairs++;
        if (!separationFrom(id, other)) continue;
        unchecked(touching[id] = true);
        unchecked(touching[other] = true);
        exchangeDamage(id, other);
        pushApart(id, other);
    }
}

function pushApart(id: i32, other: i32): void {
    const moves = isOn(id, MOVEMENT), otherMoves = isOn(other, MOVEMENT);
    let x = pushX, y = pushY;
    if (moves && otherMoves) {
        x *= HALF;
        y *= HALF;
    }
    if (moves) {
        unchecked(posX[id] += x);
        unchecked(posY[id] += y);
    }
    if (otherMoves) {
        unchecked(posX[other] -= x);
        unchecked(posY[other] -= y);
    }
}

function separationFrom(id: i32, other: i32): bool {
    const otherShape = unchecked(shape[other]);
    const x = unchecked(posX[id]), y = unchecked(posY[id]);
    const otherX = unchecked(posX[other]), otherY = unchecked(posY[other]);
    if (otherShape === SHAPE_BOX) {
        return separationFromBox(id, otherX, otherY, unchecked(width[other]) / 2, unchecked(height[other]) / 2);
    }
    if (otherShape !== SHAPE_CIRCLE) return false;
    const ownShape = unchecked(shape[id]);
    if (ownShape === SHAPE_CIRCLE) {
        return separateCircles(x, y, unchecked(bodyRadius[id]), otherX, otherY, unchecked(bodyRadius[other]));
    }
    if (ownShape !== SHAPE_BOX) return false;
    if (!separateCircleFromBox(otherX, otherY, unchecked(bodyRadius[other]), x, y, unchecked(width[id]) / 2, unchecked(height[id]) / 2)) return false;
    reversePush();
    return true;
}

function separationFromBox(id: i32, boxX: f64, boxY: f64, halfWidth: f64, halfHeight: f64): bool {
    const x = unchecked(posX[id]), y = unchecked(posY[id]);
    const ownShape = unchecked(shape[id]);
    if (ownShape === SHAPE_CIRCLE) {
        return separateCircleFromBox(x, y, unchecked(bodyRadius[id]), boxX, boxY, halfWidth, halfHeight);
    }
    if (ownShape === SHAPE_BOX) {
        return separateBoxes(x, y, unchecked(width[id]) / 2, unchecked(height[id]) / 2, boxX, boxY, halfWidth, halfHeight);
    }
    return false;
}

function collideWithTiles(id: i32): void {
    const halfWidth = halfWidthOf(id), halfHeight = halfHeightOf(id);
    const firstTileX = tileOf(unchecked(posX[id]) - halfWidth);
    const lastTileX = tileOf(unchecked(posX[id]) + halfWidth);
    const firstTileY = tileOf(unchecked(posY[id]) - halfHeight);
    const lastTileY = tileOf(unchecked(posY[id]) + halfHeight);
    for (let tileY = firstTileY; tileY <= lastTileY; tileY++) {
        for (let tileX = firstTileX; tileX <= lastTileX; tileX++) {
            if (!isSolidTile(tileX, tileY)) continue;
            const tileCentreX = (<f64>tileX + HALF) * TILE_SIZE, tileCentreY = (<f64>tileY + HALF) * TILE_SIZE;
            if (separationFromBox(id, tileCentreX, tileCentreY, HALF_TILE, HALF_TILE)) {
                unchecked(posX[id] += pushX);
                unchecked(posY[id] += pushY);
                unchecked(touching[id] = true);
            }
        }
    }
}

function entryAlong(target: i32, fromX: f64, fromY: f64, toX: f64, toY: f64): f64 {
    const targetShape = unchecked(shape[target]);
    if (targetShape === SHAPE_CIRCLE) {
        return segmentCircleEntry(fromX, fromY, toX, toY, unchecked(posX[target]), unchecked(posY[target]), unchecked(bodyRadius[target]));
    }
    if (targetShape === SHAPE_BOX) {
        return segmentBoxEntry(fromX, fromY, toX, toY, unchecked(posX[target]), unchecked(posY[target]), unchecked(width[target]) / 2, unchecked(height[target]) / 2);
    }
    return NO_HIT;
}

function wallEntryAlong(fromX: f64, fromY: f64, toX: f64, toY: f64): f64 {
    const dx = toX - fromX, dy = toY - fromY;
    const length = Math.hypot(dx, dy);
    if (length === 0) {
        return isSolidTile(tileOf(fromX), tileOf(fromY)) ? 0 : NO_HIT;
    }
    const distance = castRay(fromX, fromY, dx / length, dy / length, length);
    return distance < length ? distance / length : NO_HIT;
}

function sweepProjectile(id: i32): void {
    const fromX = isOn(id, MOVEMENT) ? unchecked(stepStartX[id]) : unchecked(posX[id]);
    const fromY = isOn(id, MOVEMENT) ? unchecked(stepStartY[id]) : unchecked(posY[id]);
    const toX = unchecked(posX[id]), toY = unchecked(posY[id]);

    let nearest = NO_HIT;
    let target = -1;
    const count = query(Math.min(fromX, toX), Math.min(fromY, toY), Math.max(fromX, toX), Math.max(fromY, toY));
    for (let i = 0; i < count; i++) {
        const other = unchecked(found[i]);
        if (!isOn(other, COLLISION) || !canCollide(id, other)) continue;
        pairs++;
        const fraction = entryAlong(other, fromX, fromY, toX, toY);
        if (fraction < nearest) {
            nearest = fraction;
            target = other;
        }
    }

    const wallFraction = hasWorld ? wallEntryAlong(fromX, fromY, toX, toY) : NO_HIT;
    if (target >= 0 && nearest <= wallFraction) {
        placeAlongSweep(id, fromX, fromY, toX, toY, nearest);
        unchecked(touching[target] = true);
        exchangeDamage(id, target);
        projectileHit(id);
    } else if (wallFraction !== NO_HIT) {
        placeAlongSweep(id, fromX, fromY, toX, toY, wallFraction);
        projectileHit(id);
    }
}

function placeAlongSweep(id: i32, fromX: f64, fromY: f64, toX: f64, toY: f64, fraction: f64): void {
    unchecked(posX[id] = fromX + (toX - fromX) * fraction);
    unchecked(posY[id] = fromY + (toY - fromY) * fraction);
}

function projectileHit(id: i32): void {
    unchecked(touching[id] = true);
    removeLater(id);
}
