import { Component, ComponentDirectory } from '../Entity';
import { Light } from './Light';

const STEADY: f64 = 0.9;
const HUM: f64 = 0.06;
const HUM_SPEED: f64 = 2.3;
const FLUTTER: f64 = 0.04;
const FLUTTER_SPEED: f64 = 11.7;
const DROPOUT_SPEED: f64 = 0.11;
const DROPOUT_THRESHOLD: f64 = 0.995;
const DROPOUT_DIM: f64 = 0.35;
const STUTTER_SPEED: f64 = 40;
const SEED_PHASE_SPREAD: f64 = 7;

export function flickerAt(time: f64, seed: f64): f64 {
    const isDroppingOut = Math.sin(time * DROPOUT_SPEED + seed * SEED_PHASE_SPREAD) > DROPOUT_THRESHOLD;
    if (isDroppingOut) {
        return DROPOUT_DIM + DROPOUT_DIM * Math.abs(Math.sin(time * STUTTER_SPEED));
    }
    return STEADY + HUM * Math.sin(time * HUM_SPEED + seed) + FLUTTER * Math.sin(time * FLUTTER_SPEED + seed * 3);
}

export class Flicker extends Component {
    private light: Light;
    private brightness: f64;
    private seed: f64;
    private time: f64 = 0;

    constructor(light: Light, brightness: f64, seed: f64 = 0) {
        super();
        this.light = light;
        this.brightness = brightness;
        this.seed = seed;
        this.show();
    }

    update(dt: f64): void {
        this.time += dt;
        this.show();
    }

    reset(): void {
        this.time = 0;
        this.show();
    }

    build(components: ComponentDirectory): void {
        components.flicker = this;
    }

    private show(): void {
        this.light.intensity = this.brightness * flickerAt(this.time, this.seed);
    }
}
