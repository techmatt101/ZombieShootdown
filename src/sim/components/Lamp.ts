import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Material } from 'apparatus/sim/core/components/Material';
import { Light, LightColour } from 'apparatus/lighting/sim/Light';
import { flickerAt } from 'apparatus/lighting/sim/Flicker';

export const SPUTTER_DURATION : number = 6;
const SPUTTER_SPEED : number = 9;
const SPUTTER_ON : number = 0.5;
const SPUTTER_DIM : number = 0.2;

export class LampLook {
    lit : i32;
    broken : i32;

    constructor(lit : i32, broken : i32) {
        this.lit = lit;
        this.broken = broken;
    }
}

export function brokenLampSputter(sinceBroken : number, time : number, seed : number) : number {
    const remaining = Math.max(0, 1 - sinceBroken / SPUTTER_DURATION);
    const spark = Math.abs(Math.sin(time * SPUTTER_SPEED + seed)) > SPUTTER_ON ? 1 : SPUTTER_DIM;
    return remaining * remaining * spark;
}

export class Lamp extends Component {
    isBroken : boolean = false;
    private light : Light;
    private material : Material;
    private brightness : number;
    private look : LampLook | null = null;
    private seed : number = 0;
    private time : number = 0;
    private sinceBroken : number = 0;

    constructor(light : Light, material : Material, brightness : number = 1) {
        super();
        this.light = light;
        this.material = material;
        this.brightness = brightness;
    }

    switchOn(look : LampLook, colour : LightColour, seed : number, isBroken : boolean) : void {
        this.look = look;
        this.seed = seed;
        this.light.coloured(colour);
        this.isBroken = isBroken;
        this.sinceBroken = isBroken ? SPUTTER_DURATION : 0;
        this.material.setSprite(isBroken ? look.broken : look.lit);
        this.show();
    }

    break() : void {
        if (this.isBroken) return;
        this.isBroken = true;
        this.sinceBroken = 0;
        const look = this.look;
        if (look !== null) this.material.setSprite(look.broken);
        this.show();
    }

    update(dt : number) : void {
        this.time += dt;
        if (this.isBroken) this.sinceBroken += dt;
        this.show();
    }

    reset() : void {
        this.isBroken = false;
        this.time = 0;
        this.sinceBroken = 0;
    }

    build(components : ComponentDirectory) : void {
        components.toGameSlot(this);
    }

    private show() : void {
        const flicker = this.isBroken ? brokenLampSputter(this.sinceBroken, this.time, this.seed) : flickerAt(this.time, this.seed);
        this.light.intensity = this.brightness * flicker;
    }
}
