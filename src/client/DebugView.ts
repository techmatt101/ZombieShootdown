import { FLOATS_PER_DEBUG_SHAPE, type Engine } from '../engine/Engine';
import type { ViewCamera } from '../engine/EngineCamera';

export enum DebugShape {
    CIRCLE,
    RECT,
    LINE,
    MARKER,
    CONE,
    DOT,
}

export const DEBUG_COLOURS : readonly string[] = ['#F00', '#FFFF00', '#0ff', '#fa0', '#ff3030', '#ffa020', '#80ff80', '#000'];

const FULL_TURN = Math.PI * 2;

export function paintDebugShapes(ctx : CanvasRenderingContext2D, shapes : Float32Array, first : number, count : number, camera : ViewCamera) {
    ctx.save();
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(Math.trunc(-camera.view.left), Math.trunc(-camera.view.top));
    for (let i = 0; i < count; i++) {
        paintShape(ctx, shapes, first + i * FLOATS_PER_DEBUG_SHAPE);
    }
    ctx.restore();
}

function paintShape(ctx : CanvasRenderingContext2D, shapes : Float32Array, at : number) {
    const colour = DEBUG_COLOURS[shapes[at + 1]];
    ctx.globalAlpha = shapes[at + 2];
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    const a = shapes[at + 3], b = shapes[at + 4], c = shapes[at + 5], d = shapes[at + 6], e = shapes[at + 7];
    switch (shapes[at] as DebugShape) {
        case DebugShape.CIRCLE:
            ctx.beginPath();
            ctx.arc(a, b, c, 0, FULL_TURN);
            ctx.stroke();
            break;
        case DebugShape.RECT:
            ctx.strokeRect(a, b, c, d);
            break;
        case DebugShape.LINE:
            ctx.beginPath();
            ctx.moveTo(a, b);
            ctx.lineTo(c, d);
            ctx.stroke();
            break;
        case DebugShape.MARKER:
            ctx.fillRect(a - c / 2, b - c / 2, c, c);
            break;
        case DebugShape.CONE:
            ctx.beginPath();
            ctx.moveTo(a, b);
            ctx.arc(a, b, c, d, e);
            ctx.closePath();
            ctx.stroke();
            break;
        case DebugShape.DOT:
            ctx.beginPath();
            ctx.arc(a, b, c, 0, FULL_TURN);
            ctx.fill();
            break;
    }
}

export function paintEngineDebug(ctx : CanvasRenderingContext2D, engine : Engine, camera : ViewCamera) {
    const { first, count, shapes } = engine.readDebugShapes();
    paintDebugShapes(ctx, shapes, first, count, camera);
}
