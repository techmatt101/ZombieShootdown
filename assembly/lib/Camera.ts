import { Vector } from './geometry/Vector';

const FOLLOW_EASING: f64 = 0.00001;
export const MIN_ZOOM: f64 = 0.5;
export const MAX_ZOOM: f64 = 2;

export class ViewBounds {
    left: f64 = 0;
    top: f64 = 0;
    right: f64 = 0;
    bottom: f64 = 0;
}

function easeTowards(distance: f64): f64 {
    const step = distance * distance * distance * FOLLOW_EASING;
    return Math.abs(step) > Math.abs(distance) ? distance : step;
}

export class Camera {
    pos: Vector;
    zoom: f64 = 1;
    target: Vector | null = null;
    readonly screenCentre: Vector;
    readonly halfView: Vector = new Vector();
    readonly view: ViewBounds = new ViewBounds();

    constructor(screenCentreX: f64, screenCentreY: f64) {
        this.screenCentre = new Vector(screenCentreX, screenCentreY);
        this.pos = new Vector(screenCentreX, screenCentreY);
        this.updateView();
    }

    get focus(): Vector {
        const target = this.target;
        return target !== null ? target : this.pos;
    }

    setTarget(target: Vector): void {
        this.target = target;
    }

    setScreenCentre(x: f64, y: f64): void {
        this.screenCentre.set(x, y);
        this.updateView();
    }

    jumpToTarget(): void {
        const target = this.target;
        if (target === null) return;
        this.pos.copy(target);
        this.updateView();
    }

    isInCurrentView(point: Vector, margin: f64 = 0): bool {
        return this.isInViewAround(this.pos, point, margin);
    }

    isInCurrentOrUpcomingView(point: Vector, margin: f64 = 0): bool {
        if (this.isInCurrentView(point, margin)) return true;
        const target = this.target;
        return target !== null && this.isInViewAround(target, point, margin);
    }

    zoomBy(amount: f64): void {
        this.zoom = Math.min(Math.max(this.zoom + amount, MIN_ZOOM), MAX_ZOOM);
        this.updateView();
    }

    update(dt: f64): void {
        const target = this.target;
        if (target !== null) {
            this.pos.x += easeTowards(target.x - this.pos.x);
            this.pos.y += easeTowards(target.y - this.pos.y);
        }
        this.updateView();
    }

    private isInViewAround(centre: Vector, point: Vector, margin: f64): bool {
        const halfWidth = this.screenCentre.x / this.zoom + margin;
        const halfHeight = this.screenCentre.y / this.zoom + margin;
        return Math.abs(point.x - centre.x) <= halfWidth && Math.abs(point.y - centre.y) <= halfHeight;
    }

    private updateView(): void {
        this.halfView.copy(this.screenCentre).scale(1 / this.zoom);
        this.view.left = this.pos.x - this.halfView.x;
        this.view.top = this.pos.y - this.halfView.y;
        this.view.right = this.pos.x + this.halfView.x;
        this.view.bottom = this.pos.y + this.halfView.y;
    }
}
