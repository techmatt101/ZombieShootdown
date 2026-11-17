import type { ViewBounds, ViewCamera } from '../engine/EngineCamera';
import type { IVector } from '../lib/geometry/IVector';

const SCREEN_CENTRE = { x: 600, y: 300 };

export class FixedCamera implements ViewCamera {
    zoom : number;
    readonly target : IVector;
    readonly halfView : IVector;
    readonly view : ViewBounds;

    constructor(targetX : number, targetY : number, zoom = 1) {
        this.zoom = zoom;
        this.target = { x: targetX, y: targetY };
        this.halfView = { x: SCREEN_CENTRE.x / zoom, y: SCREEN_CENTRE.y / zoom };
        this.view = {
            left: targetX - this.halfView.x,
            top: targetY - this.halfView.y,
            right: targetX + this.halfView.x,
            bottom: targetY + this.halfView.y,
        };
    }

    screenToWorld(screen : IVector, out : IVector) {
        out.x = this.view.left + screen.x / this.zoom;
        out.y = this.view.top + screen.y / this.zoom;
        return out;
    }

    worldToScreen(world : IVector, out : IVector) {
        out.x = (world.x - Math.trunc(this.view.left)) * this.zoom;
        out.y = (world.y - Math.trunc(this.view.top)) * this.zoom;
        return out;
    }
}
