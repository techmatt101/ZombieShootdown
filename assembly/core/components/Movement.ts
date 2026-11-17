import { Component, ComponentDirectory } from '../Entity';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';

export class Movement extends Component {
    speed: f64;
    friction: f64;
    direction: Vector = new Vector();
    stepStart: Vector = new Vector();
    private pos: Point;
    private step: Vector = new Vector();

    constructor(pos: Point, speed: f64 = 5, friction: f64 = 0) {
        super();
        this.pos = pos;
        this.stepStart.copy(pos);
        this.speed = speed;
        this.friction = friction;
    }

    update(dt: f64): void {
        this.stepStart.copy(this.pos);
        this.pos.add(this.step.copy(this.direction).normalize().scale(this.speed * dt));
        if (this.friction < 1) {
            this.pos.trajectFromDirection((this.speed - this.speed * this.friction) * dt);
        }
    }

    reset(): void {
        this.direction.reset();
        this.clearPath();
    }

    clearPath(): void {
        this.stepStart.copy(this.pos);
    }

    build(components: ComponentDirectory): void {
        components.movement = this;
    }
}
