import { describe, expect, it } from 'vitest';
import { fakeFrame, MEMORY_SIZE } from '../../testing/fakeFrame';
import { EngineLightFrame } from './EngineLightFrame';
import { MaskPictures } from './MaskPictures';

describe('EngineLightFrame', () => {
    it('reads the lights, fans, shadows and view of the frame it was given, in place', () => {
        const data = fakeFrame({ lights: [{ fanVertices: 6, shadowVertices: 3 }, { glow: 0.5 }], fanVersion: 4, viewLeft: -12.5, viewTop: 7, zoom: 0.5, focusX: 3, focusY: 4 });
        const light = new EngineLightFrame(new MaskPictures(MEMORY_SIZE, { letGo: () => {} }));
        light.read(data);
        expect(light.f32).toBe(data.f32);
        expect(light.u32).toBe(data.u32);
        expect([light.lightOffset, light.lightCount, light.hasGlow]).toEqual([data.lightOffset, 2, true]);
        expect([light.fanOffset, light.fanFloats, light.fanVersion, light.fanFirstOffset, light.fanCountOffset])
            .toEqual([data.fanOffset, data.fanFloats, 4, data.fanFirstOffset, data.fanCountOffset]);
        expect([light.shadowOffset, light.shadowFloats, light.shadowFirstOffset, light.shadowCountOffset])
            .toEqual([data.shadowOffset, 6, data.shadowFirstOffset, data.shadowCountOffset]);
        expect([light.viewLeft, light.viewTop, light.zoom, light.focusX, light.focusY]).toEqual([-12.5, 7, 0.5, 3, 4]);
    });

    it('gives each remembered chunk its mask by id and version, from where the frame keeps it', () => {
        const data = fakeFrame({ memory: [{ id: 11, version: 2 }, { id: 12, version: 5 }] });
        const masks = new MaskPictures(MEMORY_SIZE, { letGo: () => {} });
        const light = new EngineLightFrame(masks);
        light.read(data);
        expect([light.memoryCount, light.memoryOriginOffset]).toEqual([2, data.memoryQuadOffset]);
        const second = light.memoryMask(1);
        expect(second.version).toBe(5);
        expect(second.readPixels().byteOffset).toBe(data.u32[data.memoryMaskOffset + 1]);
        expect(masks.maskOf(12, 6, data.u8, data.u32[data.memoryMaskOffset + 1])).toBe(second);
        expect(masks.count).toBe(1);
    });
});
