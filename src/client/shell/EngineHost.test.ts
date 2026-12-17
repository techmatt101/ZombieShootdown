import { describe, expect, it } from 'vitest';
import type { Engine } from '../../engine/Engine';
import { fakeFrame } from '../../testing/fakeFrame';
import { EngineHost } from './EngineHost';
import { ZsInput } from './ZsInput';

class RecordingEngine {
    readonly calls : string[] = [];
    readonly data = fakeFrame({ viewLeft: -40.75, viewTop: 20.5, zoom: 2 });

    step(dt : number) {
        this.calls.push(`step ${dt}`);
    }

    readFrame() {
        this.calls.push('read frame');
        return this.data;
    }
}

describe('EngineHost', () => {
    it('steps the engine between what the game does around each step', () => {
        const engine = new RecordingEngine();
        const host = new EngineHost(engine as unknown as Engine, [], {
            beforeStep: (dt) => engine.calls.push(`before ${dt}`),
            stepped: () => engine.calls.push('stepped'),
        });
        host.step(new ZsInput(), 0.25);
        expect(engine.calls).toEqual(['before 0.25', 'step 0.25', 'stepped']);
    });

    it('shows the frame the engine builds, its camera in whole pixels of the view', () => {
        const engine = new RecordingEngine();
        const host = new EngineHost(engine as unknown as Engine, [], { beforeStep: () => {}, stepped: () => {} });
        const frame = host.frame(0.5);
        expect(frame.data).toBe(engine.data);
        expect(frame.dt).toBe(0.5);
        expect([frame.camera.left, frame.camera.top, frame.camera.zoom]).toEqual([-40, 20, 2]);
        expect(host.frame(0)).toBe(frame);
        expect(host.spritesAhead()).toEqual([]);
    });

    it('says every sprite ahead once, for the shell to wait for as it attaches', () => {
        const host = new EngineHost(new RecordingEngine() as unknown as Engine, [3, 7], { beforeStep: () => {}, stepped: () => {} });
        expect(host.spritesAhead()).toEqual([3, 7]);
        expect(host.spritesAhead()).toEqual([]);
        expect(host.isPaused()).toBe(false);
    });
});
