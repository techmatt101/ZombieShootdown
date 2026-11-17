import { Component, ComponentDirectory } from '../Entity';
import { Light } from './Light';
import { Material } from './Material';
import { Point } from '../../lib/geometry/Point';

export const FLASH_LIGHT_DURATION: f64 = 1.2;

export class FlashGlow {
    constructor(public pos: Point, public material: Material, public muzzle: Point, public reach: f64) {}
}

export class MuzzleFlash extends Component {
    private light: Light;
    private glow: FlashGlow;
    private peakBrightness: f64;
    private sinceFired: f64 = Infinity;

    constructor(light: Light, glow: FlashGlow, peakBrightness: f64 = 1) {
        super();
        this.light = light;
        this.glow = glow;
        this.peakBrightness = peakBrightness;
    }

    get isFlashing(): bool {
        return this.sinceFired < FLASH_LIGHT_DURATION;
    }

    trigger(): void {
        this.sinceFired = 0;
        this.show();
    }

    update(dt: f64): void {
        if (!this.isFlashing) return;
        this.sinceFired += dt;
        this.show();
    }

    reset(): void {
        this.sinceFired = Infinity;
        this.show();
    }

    build(components: ComponentDirectory): void {
        components.muzzleFlash = this;
    }

    private show(): void {
        const fade = Math.max(0, 1 - this.sinceFired / FLASH_LIGHT_DURATION);
        const intensity = fade * fade;
        this.light.intensity = intensity * this.peakBrightness;
        const glow = this.glow;
        glow.material.active = intensity > 0;
        glow.material.opacity = intensity;
        if (intensity > 0) {
            const facing = glow.muzzle.direction;
            glow.pos.x = glow.muzzle.x + Math.cos(facing) * glow.reach;
            glow.pos.y = glow.muzzle.y + Math.sin(facing) * glow.reach;
        }
    }
}
