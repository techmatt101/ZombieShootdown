import { describe, expect, it } from 'vitest';
import { DEBUG_COLOURS, DebugShape, paintDebugShapes } from './DebugView';
import { FLOATS_PER_DEBUG_SHAPE } from '../engine/Engine';
import { recordingContext } from '../testing/fakeCanvas';
import { FixedCamera } from '../testing/fixedCamera';

function shapes(...records : number[][]) {
    const data = new Float32Array(2 + records.length * FLOATS_PER_DEBUG_SHAPE);
    for (let i = 0; i < records.length; i++) data.set(records[i], 2 + i * FLOATS_PER_DEBUG_SHAPE);
    return data;
}

describe('debug view', () => {
    it('draws in world space through the camera', () => {
        const { context, calls } = recordingContext();
        paintDebugShapes(context, shapes(), 2, 0, new FixedCamera(1000, 1000, 2));
        expect(calls.slice(0, 3).map((call) => call.method)).toEqual(['save', 'scale', 'translate']);
        expect(calls[1].args).toEqual([2, 2]);
        expect(calls[2].args).toEqual([-700, -850]);
    });

    it('draws collision circles, boxes, rays, light points and view cones in their colours', () => {
        const { context, calls } = recordingContext();
        const data = shapes(
            [DebugShape.CIRCLE, 1, 1, 10, 20, 21, 0, 0],
            [DebugShape.RECT, 0, 1, 1, 2, 3, 4, 0],
            [DebugShape.LINE, 2, 0.2, 0, 0, 5, 5, 0],
            [DebugShape.MARKER, 3, 1, 8, 8, 4, 0, 0],
            [DebugShape.CONE, 4, 1, 0, 0, 30, -1, 1],
        );
        paintDebugShapes(context, data, 2, 5, new FixedCamera(0, 0));
        const methods = calls.map((call) => call.method);
        expect(methods).toContain('arc');
        expect(calls.find((call) => call.method === 'strokeRect')?.args).toEqual([1, 2, 3, 4]);
        expect(calls.find((call) => call.method === 'fillRect')?.args).toEqual([6, 6, 4, 4]);
        expect(calls.find((call) => call.method === 'lineTo')?.args).toEqual([5, 5]);
        expect(DEBUG_COLOURS[1]).toBe('#FFFF00');
    });
});
