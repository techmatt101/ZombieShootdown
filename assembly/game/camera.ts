import { NO_ENTITY, posX, posY } from '../entities/store';

const FOLLOW_EASING: f64 = 0.00001;
export const MIN_ZOOM: f64 = 0.5;
export const MAX_ZOOM: f64 = 2;

export class Camera {
    x: f64 = 0;
    y: f64 = 0;
    zoom: f64 = 1;
    target: i32 = NO_ENTITY;
    screenCentreX: f64 = 0;
    screenCentreY: f64 = 0;
    halfViewWidth: f64 = 0;
    halfViewHeight: f64 = 0;
    left: f64 = 0;
    top: f64 = 0;
    right: f64 = 0;
    bottom: f64 = 0;
}

export const camera = new Camera();

export function resetCamera(screenCentreX: f64, screenCentreY: f64): void {
    camera.screenCentreX = screenCentreX;
    camera.screenCentreY = screenCentreY;
    camera.x = screenCentreX;
    camera.y = screenCentreY;
    camera.zoom = 1;
    camera.target = NO_ENTITY;
    updateView();
}

export function setScreenCentre(screenCentreX: f64, screenCentreY: f64): void {
    camera.screenCentreX = screenCentreX;
    camera.screenCentreY = screenCentreY;
    updateView();
}

function easeTowards(distance: f64): f64 {
    const step = distance * distance * distance * FOLLOW_EASING;
    return Math.abs(step) > Math.abs(distance) ? distance : step;
}

export function followTarget(): void {
    const target = camera.target;
    if (target !== NO_ENTITY) {
        camera.x += easeTowards(unchecked(posX[target]) - camera.x);
        camera.y += easeTowards(unchecked(posY[target]) - camera.y);
    }
    updateView();
}

export function jumpToTarget(): void {
    const target = camera.target;
    if (target === NO_ENTITY) return;
    camera.x = unchecked(posX[target]);
    camera.y = unchecked(posY[target]);
    updateView();
}

export function zoomBy(amount: f64): void {
    camera.zoom = Math.min(Math.max(camera.zoom + amount, MIN_ZOOM), MAX_ZOOM);
    updateView();
}

function isInViewAround(centreX: f64, centreY: f64, x: f64, y: f64, margin: f64): bool {
    const halfWidth = camera.screenCentreX / camera.zoom + margin;
    const halfHeight = camera.screenCentreY / camera.zoom + margin;
    return Math.abs(x - centreX) <= halfWidth && Math.abs(y - centreY) <= halfHeight;
}

export function isInCurrentView(x: f64, y: f64, margin: f64): bool {
    return isInViewAround(camera.x, camera.y, x, y, margin);
}

export function isInCurrentOrUpcomingView(x: f64, y: f64, margin: f64): bool {
    if (isInCurrentView(x, y, margin)) return true;
    const target = camera.target;
    return target !== NO_ENTITY && isInViewAround(unchecked(posX[target]), unchecked(posY[target]), x, y, margin);
}

export function focusX(): f64 {
    return camera.target === NO_ENTITY ? camera.x : unchecked(posX[camera.target]);
}

export function focusY(): f64 {
    return camera.target === NO_ENTITY ? camera.y : unchecked(posY[camera.target]);
}

function updateView(): void {
    camera.halfViewWidth = camera.screenCentreX / camera.zoom;
    camera.halfViewHeight = camera.screenCentreY / camera.zoom;
    camera.left = camera.x - camera.halfViewWidth;
    camera.top = camera.y - camera.halfViewHeight;
    camera.right = camera.x + camera.halfViewWidth;
    camera.bottom = camera.y + camera.halfViewHeight;
}
