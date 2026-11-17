import { MOVEMENT, entityBound, facing, isOn, posX, posY } from '../entities/store';
import { moveFriction, moveSpeed, moveX, moveY, stepStartX, stepStartY } from '../entities/components';

export function moveEntities(dt: f64): void {
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!isOn(id, MOVEMENT)) continue;
        moveEntity(id, dt);
    }
}

export function moveEntity(id: i32, dt: f64): void {
    const x = unchecked(posX[id]), y = unchecked(posY[id]);
    unchecked(stepStartX[id] = x);
    unchecked(stepStartY[id] = y);
    const speed = unchecked(moveSpeed[id]);
    let dx = unchecked(moveX[id]), dy = unchecked(moveY[id]);
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length > 0) {
        dx /= length;
        dy /= length;
    }
    let nextX = x + dx * speed * dt;
    let nextY = y + dy * speed * dt;
    const friction = unchecked(moveFriction[id]);
    if (friction < 1) {
        const drift = (speed - speed * friction) * dt;
        const direction = unchecked(facing[id]);
        nextX += drift * Math.cos(direction);
        nextY += drift * Math.sin(direction);
    }
    unchecked(posX[id] = nextX);
    unchecked(posY[id] = nextY);
}
