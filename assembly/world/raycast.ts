import { TILE_SIZE, tileOf } from './constants';
import { isSolidTile } from './tileMap';

export function castRay(originX: f64, originY: f64, directionX: f64, directionY: f64, maxDistance: f64): f64 {
    let tileX = tileOf(originX);
    let tileY = tileOf(originY);
    if (isSolidTile(tileX, tileY)) {
        return 0;
    }

    const stepX: i32 = directionX > 0 ? 1 : -1;
    const stepY: i32 = directionY > 0 ? 1 : -1;
    const distancePerTileX = directionX === 0 ? Infinity : Math.abs(TILE_SIZE / directionX);
    const distancePerTileY = directionY === 0 ? Infinity : Math.abs(TILE_SIZE / directionY);
    const nextBoundaryX = directionX > 0 ? <f64>(tileX + 1) * TILE_SIZE : <f64>tileX * TILE_SIZE;
    const nextBoundaryY = directionY > 0 ? <f64>(tileY + 1) * TILE_SIZE : <f64>tileY * TILE_SIZE;
    let distanceToNextX = directionX === 0 ? Infinity : (nextBoundaryX - originX) / directionX;
    let distanceToNextY = directionY === 0 ? Infinity : (nextBoundaryY - originY) / directionY;

    while (true) {
        let distance: f64;
        if (distanceToNextX < distanceToNextY) {
            distance = distanceToNextX;
            tileX += stepX;
            distanceToNextX += distancePerTileX;
        } else {
            distance = distanceToNextY;
            tileY += stepY;
            distanceToNextY += distancePerTileY;
        }
        if (distance >= maxDistance) {
            return maxDistance;
        }
        if (isSolidTile(tileX, tileY)) {
            return distance;
        }
    }
}

export function hasClearLine(fromX: f64, fromY: f64, toX: f64, toY: f64): bool {
    const distance = Math.hypot(toX - fromX, toY - fromY);
    if (distance === 0) {
        return !isSolidTile(tileOf(fromX), tileOf(fromY));
    }
    return castRay(fromX, fromY, (toX - fromX) / distance, (toY - fromY) / distance, distance) >= distance;
}
