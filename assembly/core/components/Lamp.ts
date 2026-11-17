import { Component, ComponentDirectory } from '../Entity';
import { Light, LightColour } from './Light';
import { Material } from './Material';
import { flickerAt } from './Flicker';
import { Texture } from '../../lib/Texture';

export const SPUTTER_DURATION: f64 = 6;
const SPUTTER_SPEED: f64 = 9;
const SPUTTER_ON: f64 = 0.5;
const SPUTTER_DIM: f64 = 0.2;

export class LampLook {
    constructor(public lit: Texture, public broken: Texture) {}
}

export function brokenLampSputter(sinceBroken: f64, time: f64, seed: f64): f64 {
    const remaining = Math.max(0, 1 - sinceBroken / SPUTTER_DURATION);
    const spark = Math.abs(Math.sin(time * SPUTTER_SPEED + seed)) > SPUTTER_ON ? 1 : SPUTTER_DIM;
    return remaining * remaining * spark;
}

export class Lamp extends Component {
    isBroken: bool = false;
    private light: Light;
    private material: Material;
    private brightness: f64;
    private look: LampLook | null = null;
    private seed: f64 = 0;
    private time: f64 = 0;
    private sinceBroken: f64 = 0;

    constructor(light: Light, material: Material, brightness: f64 = 1) {
        super();
        this.light = light;
        this.material = material;
        this.brightness = brightness;
    }

    switchOn(look: LampLook, colour: LightColour, seed: f64, isBroken: bool): void {
        this.look = look;
        this.seed = seed;
        this.light.coloured(colour);
        this.isBroken = isBroken;
        this.sinceBroken = isBroken ? SPUTTER_DURATION : 0;
        this.material.setTexture(isBroken ? look.broken : look.lit);
        this.show();
    }

    break(): void {
        if (this.isBroken) return;
        this.isBroken = true;
        this.sinceBroken = 0;
        const look = this.look;
        if (look !== null) this.material.setTexture(look.broken);
        this.show();
    }

    update(dt: f64): void {
        this.time += dt;
        if (this.isBroken) this.sinceBroken += dt;
        this.show();
    }

    reset(): void {
        this.isBroken = false;
        this.time = 0;
        this.sinceBroken = 0;
    }

    build(components: ComponentDirectory): void {
        components.lamp = this;
    }

    private show(): void {
        const flicker = this.isBroken ? brokenLampSputter(this.sinceBroken, this.time, this.seed) : flickerAt(this.time, this.seed);
        this.light.intensity = this.brightness * flicker;
    }
}
