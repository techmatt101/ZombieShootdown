import { Box } from './Box';
import { Circle } from './Circle';
import { Vector } from './Vector';

export const NO_HIT: f64 = Infinity;

export function boxesOverlap(a: Box, b: Box): bool {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function separateBoxes(box: Box, from: Box, push: Vector): bool {
    if (!boxesOverlap(box, from)) return false;
    const dx = box.pos.x - from.pos.x, dy = box.pos.y - from.pos.y;
    const depthX = (dx > 0 ? 1 : -1) * (box.width + from.width) / 2 - dx;
    const depthY = (dy > 0 ? 1 : -1) * (box.height + from.height) / 2 - dy;
    if (Math.abs(depthX) <= Math.abs(depthY)) {
        push.set(depthX, 0);
    } else {
        push.set(0, depthY);
    }
    return true;
}

export function separateCircles(circle: Circle, from: Circle, push: Vector): bool {
    const dx = circle.pos.x - from.pos.x, dy = circle.pos.y - from.pos.y;
    const reach = circle.radius + from.radius;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= reach * reach) return false;
    const distance = Math.sqrt(distanceSquared);
    if (distance === 0) {
        push.set(reach, 0);
    } else {
        const depth = (reach - distance) / distance;
        push.set(dx * depth, dy * depth);
    }
    return true;
}

export function separateCircleFromBox(circle: Circle, box: Box, push: Vector): bool {
    const x = circle.pos.x, y = circle.pos.y, radius = circle.radius;
    const closestX = Math.min(Math.max(x, box.left), box.right);
    const closestY = Math.min(Math.max(y, box.top), box.bottom);
    const dx = x - closestX, dy = y - closestY;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= radius * radius) return false;
    if (distanceSquared > 0) {
        const distance = Math.sqrt(distanceSquared);
        const depth = (radius - distance) / distance;
        push.set(dx * depth, dy * depth);
        return true;
    }
    pushCentreOutOfBox(circle, box, push);
    return true;
}

function pushCentreOutOfBox(circle: Circle, box: Box, push: Vector): void {
    const x = circle.pos.x, y = circle.pos.y;
    const toLeft = x - box.left, toRight = box.right - x, toTop = y - box.top, toBottom = box.bottom - y;
    const nearest = Math.min(Math.min(toLeft, toRight), Math.min(toTop, toBottom));
    if (nearest === toLeft) push.set(-(toLeft + circle.radius), 0);
    else if (nearest === toRight) push.set(toRight + circle.radius, 0);
    else if (nearest === toTop) push.set(0, -(toTop + circle.radius));
    else push.set(0, toBottom + circle.radius);
}

export function distanceToBox(box: Box, point: Vector): f64 {
    const dx = Math.max(Math.max(box.left - point.x, 0), point.x - box.right);
    const dy = Math.max(Math.max(box.top - point.y, 0), point.y - box.bottom);
    return Math.hypot(dx, dy);
}

export function segmentCircleEntry(from: Vector, to: Vector, circle: Circle): f64 {
    const fx = from.x - circle.pos.x, fy = from.y - circle.pos.y;
    const startInside = fx * fx + fy * fy - circle.radius * circle.radius;
    if (startInside <= 0) return 0;
    const dx = to.x - from.x, dy = to.y - from.y;
    const a = dx * dx + dy * dy;
    if (a === 0) return NO_HIT;
    const b = 2 * (fx * dx + fy * dy);
    const discriminant = b * b - 4 * a * startInside;
    if (discriminant < 0) return NO_HIT;
    const entry = (-b - Math.sqrt(discriminant)) / (2 * a);
    return entry >= 0 && entry <= 1 ? entry : NO_HIT;
}

export function segmentBoxEntry(from: Vector, to: Vector, box: Box): f64 {
    let entry: f64 = 0, exit: f64 = 1;
    const dx = to.x - from.x, dy = to.y - from.y;
    if (dx === 0) {
        if (from.x < box.left || from.x > box.right) return NO_HIT;
    } else {
        const toLeft = (box.left - from.x) / dx, toRight = (box.right - from.x) / dx;
        entry = Math.max(entry, Math.min(toLeft, toRight));
        exit = Math.min(exit, Math.max(toLeft, toRight));
    }
    if (dy === 0) {
        if (from.y < box.top || from.y > box.bottom) return NO_HIT;
    } else {
        const toTop = (box.top - from.y) / dy, toBottom = (box.bottom - from.y) / dy;
        entry = Math.max(entry, Math.min(toTop, toBottom));
        exit = Math.min(exit, Math.max(toTop, toBottom));
    }
    return entry <= exit ? entry : NO_HIT;
}
