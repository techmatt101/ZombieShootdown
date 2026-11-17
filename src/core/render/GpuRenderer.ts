import type { GpuContext } from './gpu/GpuContext';
import { GpuPainter } from './gpu/GpuPainter';
import type { FrameData } from './gpu/FrameData';
import type { TextureLookup } from '../../engine/TextureRegistry';
import { loadImage } from '../../lib/assets';
import type { TextureSource } from '../../lib/Texture';

const CHUNK_SIZE = 672;
const REMEMBERED_BRIGHTNESS = 0.12;
const OUT_OF_VIEW_LIGHTING = 0.25;
const EXPOSURE = 1.5;
const CONTRAST = 1.6;
const BRIGHTEST_LIGHTING = 1.6;
const NEAR_SHADOW_SOFTNESS = 0.1;
const FAR_SHADOW_SOFTNESS = 10;
const SOFTEST_SHADOW_DISTANCE = 500;
const NORMAL_MAP_STRENGTH = 0.7;
const LIGHT_HEIGHT = 60;

export class GpuRenderer {
    #painter : GpuPainter | null = null;
    #isDisposed = false;
    #drawCalls = 0;

    get drawCalls() {
        return this.#drawCalls;
    }

    get isReady() {
        return this.#painter !== null;
    }

    async init(gpu : GpuContext, memorySize : number) {
        const vision = await loadImage('vision');
        if (this.#isDisposed) return;
        this.#painter = new GpuPainter(gpu, {
            chunkSize: CHUNK_SIZE,
            rememberedBrightness: REMEMBERED_BRIGHTNESS,
            outOfViewLighting: OUT_OF_VIEW_LIGHTING,
            exposure: EXPOSURE,
            contrast: CONTRAST,
            brightestLighting: BRIGHTEST_LIGHTING,
            nearShadowSoftness: NEAR_SHADOW_SOFTNESS,
            farShadowSoftness: FAR_SHADOW_SOFTNESS,
            softestShadowDistance: SOFTEST_SHADOW_DISTANCE,
            normalMapStrength: NORMAL_MAP_STRENGTH,
            lightHeight: LIGHT_HEIGHT,
        }, vision, memorySize);
    }

    paint(frame : FrameData, textures : TextureLookup, isLit : boolean) {
        const painter = this.#painter;
        if (painter === null) return;
        this.#drawCalls = painter.paint(frame, textures, isLit);
    }

    release(source : TextureSource) {
        this.#painter?.release(source);
    }

    dispose() {
        this.#isDisposed = true;
        this.#painter?.dispose();
        this.#painter = null;
    }
}
