import { NO_ENTITY, alive, facing, moveTo } from '../entities/store';
import { spawnDeadZombie } from '../entities/factories';
import { playAnimation } from '../render/animations';

const MAX_DEAD_BODIES: i32 = 64;

const bodies = new StaticArray<i32>(MAX_DEAD_BODIES);
let bodyCount: i32 = 0;
let oldest: i32 = 0;

export function clearDeadBodies(): void {
    bodyCount = 0;
    oldest = 0;
}

export function deadBodyCount(): i32 {
    return bodyCount;
}

export function placeDeadBody(x: f64, y: f64, direction: f64): void {
    let body: i32;
    if (bodyCount < MAX_DEAD_BODIES) {
        body = spawnDeadZombie(x, y, direction);
        if (body === NO_ENTITY) return;
        unchecked(bodies[bodyCount++] = body);
    } else {
        body = unchecked(bodies[oldest]);
        oldest = (oldest + 1) % MAX_DEAD_BODIES;
        if (!unchecked(alive[body])) return;
        moveTo(body, x, y);
        unchecked(facing[body] = direction);
    }
    playAnimation(body);
}
