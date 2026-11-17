export const NO_HIT: f64 = Infinity;

export let pushX: f64 = 0;
export let pushY: f64 = 0;

function setPush(x: f64, y: f64): void {
    pushX = x;
    pushY = y;
}

export function reversePush(): void {
    pushX = -pushX;
    pushY = -pushY;
}

export function boxesOverlap(ax: f64, ay: f64, aHalfWidth: f64, aHalfHeight: f64, bx: f64, by: f64, bHalfWidth: f64, bHalfHeight: f64): bool {
    return ax - aHalfWidth < bx + bHalfWidth && ax + aHalfWidth > bx - bHalfWidth
        && ay - aHalfHeight < by + bHalfHeight && ay + aHalfHeight > by - bHalfHeight;
}

export function separateBoxes(ax: f64, ay: f64, aHalfWidth: f64, aHalfHeight: f64, bx: f64, by: f64, bHalfWidth: f64, bHalfHeight: f64): bool {
    if (!boxesOverlap(ax, ay, aHalfWidth, aHalfHeight, bx, by, bHalfWidth, bHalfHeight)) return false;
    const dx = ax - bx, dy = ay - by;
    const depthX = (dx > 0 ? 1 : -1) * (aHalfWidth + bHalfWidth) - dx;
    const depthY = (dy > 0 ? 1 : -1) * (aHalfHeight + bHalfHeight) - dy;
    if (Math.abs(depthX) <= Math.abs(depthY)) {
        setPush(depthX, 0);
    } else {
        setPush(0, depthY);
    }
    return true;
}

export function separateCircles(ax: f64, ay: f64, aRadius: f64, bx: f64, by: f64, bRadius: f64): bool {
    const dx = ax - bx, dy = ay - by;
    const reach = aRadius + bRadius;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= reach * reach) return false;
    const distance = Math.sqrt(distanceSquared);
    if (distance === 0) {
        setPush(reach, 0);
    } else {
        const depth = (reach - distance) / distance;
        setPush(dx * depth, dy * depth);
    }
    return true;
}

export function separateCircleFromBox(x: f64, y: f64, radius: f64, boxX: f64, boxY: f64, halfWidth: f64, halfHeight: f64): bool {
    const left = boxX - halfWidth, right = boxX + halfWidth, top = boxY - halfHeight, bottom = boxY + halfHeight;
    const closestX = Math.min(Math.max(x, left), right);
    const closestY = Math.min(Math.max(y, top), bottom);
    const dx = x - closestX, dy = y - closestY;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= radius * radius) return false;
    if (distanceSquared > 0) {
        const distance = Math.sqrt(distanceSquared);
        const depth = (radius - distance) / distance;
        setPush(dx * depth, dy * depth);
        return true;
    }
    const toLeft = x - left, toRight = right - x, toTop = y - top, toBottom = bottom - y;
    const nearest = Math.min(Math.min(toLeft, toRight), Math.min(toTop, toBottom));
    if (nearest === toLeft) setPush(-(toLeft + radius), 0);
    else if (nearest === toRight) setPush(toRight + radius, 0);
    else if (nearest === toTop) setPush(0, -(toTop + radius));
    else setPush(0, toBottom + radius);
    return true;
}

export function distanceToBox(boxX: f64, boxY: f64, halfWidth: f64, halfHeight: f64, x: f64, y: f64): f64 {
    const dx = Math.max(Math.max(boxX - halfWidth - x, 0), x - (boxX + halfWidth));
    const dy = Math.max(Math.max(boxY - halfHeight - y, 0), y - (boxY + halfHeight));
    return Math.hypot(dx, dy);
}

export function segmentCircleEntry(fromX: f64, fromY: f64, toX: f64, toY: f64, circleX: f64, circleY: f64, radius: f64): f64 {
    const fx = fromX - circleX, fy = fromY - circleY;
    const startInside = fx * fx + fy * fy - radius * radius;
    if (startInside <= 0) return 0;
    const dx = toX - fromX, dy = toY - fromY;
    const a = dx * dx + dy * dy;
    if (a === 0) return NO_HIT;
    const b = 2 * (fx * dx + fy * dy);
    const discriminant = b * b - 4 * a * startInside;
    if (discriminant < 0) return NO_HIT;
    const entry = (-b - Math.sqrt(discriminant)) / (2 * a);
    return entry >= 0 && entry <= 1 ? entry : NO_HIT;
}

export function segmentBoxEntry(fromX: f64, fromY: f64, toX: f64, toY: f64, boxX: f64, boxY: f64, halfWidth: f64, halfHeight: f64): f64 {
    const left = boxX - halfWidth, right = boxX + halfWidth, top = boxY - halfHeight, bottom = boxY + halfHeight;
    let entry: f64 = 0, exit: f64 = 1;
    const dx = toX - fromX, dy = toY - fromY;
    if (dx === 0) {
        if (fromX < left || fromX > right) return NO_HIT;
    } else {
        const toLeft = (left - fromX) / dx, toRight = (right - fromX) / dx;
        entry = Math.max(entry, Math.min(toLeft, toRight));
        exit = Math.min(exit, Math.max(toLeft, toRight));
    }
    if (dy === 0) {
        if (fromY < top || fromY > bottom) return NO_HIT;
    } else {
        const toTop = (top - fromY) / dy, toBottom = (bottom - fromY) / dy;
        entry = Math.max(entry, Math.min(toTop, toBottom));
        exit = Math.min(exit, Math.max(toTop, toBottom));
    }
    return entry <= exit ? entry : NO_HIT;
}
