import type { Engine } from './Engine';
import type { IVector } from '../lib/geometry/IVector';

export interface ViewBounds {
    left : number;
    top : number;
    right : number;
    bottom : number;
}

export interface ViewCamera {
    readonly zoom : number;
    readonly view : ViewBounds;
    readonly target : IVector;
    readonly halfView : IVector;
    screenToWorld(screen : IVector, out : IVector) : IVector;
    worldToScreen(world : IVector, out : IVector) : IVector;
}

export class EngineCamera implements ViewCamera {
    zoom = 1;
    readonly view : ViewBounds = { left: 0, top: 0, right: 0, bottom: 0 };
    readonly target = { x: 0, y: 0 };
    readonly halfView = { x: 0, y: 0 };
    #engine : Engine;

    constructor(engine : Engine) {
        this.#engine = engine;
    }

    refresh() {
        const exports = this.#engine.exports;
        this.zoom = exports.cameraZoom();
        this.halfView.x = exports.halfViewWidth();
        this.halfView.y = exports.halfViewHeight();
        this.view.left = exports.viewLeft();
        this.view.top = exports.viewTop();
        this.view.right = this.view.left + this.halfView.x * 2;
        this.view.bottom = this.view.top + this.halfView.y * 2;
        this.target.x = exports.focusWorldX();
        this.target.y = exports.focusWorldY();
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

    zoomBy(amount : number) {
        this.#engine.exports.zoomBy(amount);
        this.refresh();
    }
}
