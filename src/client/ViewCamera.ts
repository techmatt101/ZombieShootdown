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
