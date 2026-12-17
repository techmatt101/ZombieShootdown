import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Material } from 'apparatus/sim/core/components/Material';
import { Point } from 'apparatus/sim/geometry/Point';
import { Light } from 'apparatus/lighting/sim/Light';

export const FLASH_LIGHT_DURATION : number = 1.2;

export class FlashGlow {
    pos : Point;
    material : Material;
    muzzle : Point;
    reach : number;

    constructor(pos : Point, material : Material, muzzle : Point, reach : number) {
        this.pos = pos;
        this.material = material;
        this.muzzle = muzzle;
        this.reach = reach;
    }
}

export class MuzzleFlash extends Component {
    private light : Light;
    private glow : FlashGlow;
    private peakBrightness : number;
    private sinceFired : number = Infinity;

    constructor(light : Light, glow : FlashGlow, peakBrightness : number = 1) {
        super();
        this.light = light;
        this.glow = glow;
        this.peakBrightness = peakBrightness;
    }

    get isFlashing() : boolean {
        return this.sinceFired < FLASH_LIGHT_DURATION;
    }

    trigger() : void {
        this.sinceFired = 0;
        this.show();
    }

    update(dt : number) : void {
        if (!this.isFlashing) return;
        this.sinceFired += dt;
        this.show();
    }

    reset() : void {
        this.sinceFired = Infinity;
        this.show();
    }

    build(components : ComponentDirectory) : void {
        components.toGameSlot(this);
    }

    private show() : void {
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
