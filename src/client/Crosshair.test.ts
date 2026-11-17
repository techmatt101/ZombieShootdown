import { describe, expect, it, vi } from 'vitest';
import { Crosshair } from './Crosshair';
import { recordingContext } from '../testing/fakeCanvas';
import { FixedCamera } from '../testing/fixedCamera';

const crosshairImage = { width: 32, height: 32 };
vi.mock('../lib/assets', () => ({ loadImage: () => Promise.resolve(crosshairImage) }));

describe('Crosshair', () => {
    it('draws the crosshair on the HUD, centred on the aim point on screen', async () => {
        const crosshair = new Crosshair(new FixedCamera(100, 100));
        await Promise.resolve();
        const { context, calls } = recordingContext();
        crosshair.paint(context, { x: 150, y: 80 });
        expect(calls).toEqual([{ method: 'drawImage', args: [crosshairImage, 634, 264, 32, 32] }]);
    });

    it('scales with zoom like the world it sits on', async () => {
        const crosshair = new Crosshair(new FixedCamera(100, 100, 2));
        await Promise.resolve();
        const { context, calls } = recordingContext();
        crosshair.paint(context, { x: 150, y: 80 });
        expect(calls).toEqual([{ method: 'drawImage', args: [crosshairImage, 684, 244, 32, 32] }]);
    });

    it('draws nothing before its image has loaded', () => {
        const crosshair = new Crosshair(new FixedCamera(100, 100));
        const { context, calls } = recordingContext();
        crosshair.paint(context, { x: 150, y: 80 });
        expect(calls).toEqual([]);
    });
});
