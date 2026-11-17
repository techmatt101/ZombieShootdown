import { Component, ComponentDirectory } from '../Entity';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Polygon } from '../../lighting/Polygon';

export const DEFAULT_SOFT_EDGE: f64 = 0.15;
const NEVER_COMPUTED: i32 = -1;

export class LightColour {
    constructor(public r: f64, public g: f64, public b: f64) {}
}

export const WHITE_LIGHT: LightColour = new LightColour(1, 1, 1);
export const NO_LIGHT: LightColour = new LightColour(0, 0, 0);

export class LightCone {
    constructor(public aim: Point, public halfAngle: f64, public softEdge: f64 = DEFAULT_SOFT_EDGE) {}
}

export class LitArea {
    x: f64 = 0;
    y: f64 = 0;
    direction: f64 = 0;
    radius: f64 = 0;
    tileMapVersion: i32 = NEVER_COMPUTED;
    polygon: Polygon = new Polygon();
}

export class Light extends Component {
    pos: Vector;
    radius: f64;
    intensity: f64 = 1;
    isSight: bool = false;
    glow: f64 = 0;
    colour: LightColour = WHITE_LIGHT;
    glowColour: LightColour = WHITE_LIGHT;
    cone: LightCone | null = null;
    fade: f64 = 1;
    litArea: LitArea = new LitArea();

    constructor(pos: Vector, radius: f64) {
        super();
        this.pos = pos;
        this.radius = radius;
    }

    get isLit(): bool {
        return this.active && this.intensity > 0;
    }

    brightness(intensity: f64): Light {
        this.intensity = intensity;
        return this;
    }

    asSight(): Light {
        this.isSight = true;
        return this;
    }

    coloured(colour: LightColour): Light {
        this.colour = colour;
        this.glowColour = colour;
        return this;
    }

    glowing(glow: f64, colour: LightColour): Light {
        this.glow = glow;
        this.glowColour = colour;
        return this;
    }

    shining(cone: LightCone): Light {
        this.cone = cone;
        return this;
    }

    fading(fade: f64): Light {
        this.fade = fade;
        return this;
    }

    build(components: ComponentDirectory): void {
        components.light = this;
    }
}
