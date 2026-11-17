import { Vector } from './Vector';

export class Point extends Vector {
    constructor(x: f64 = 0, y: f64 = 0, public direction: f64 = 0) {
        super(x, y);
    }

    reset(): Point {
        this.x = 0;
        this.y = 0;
        this.direction = 0;
        return this;
    }

    trajectFromDirection(speed: f64): Point {
        this.traject(speed, this.direction);
        return this;
    }

    faceTowards(other: Vector): Point {
        this.direction = Math.atan2(other.y - this.y, other.x - this.x);
        return this;
    }

    copyPoint(other: Point): Point {
        this.x = other.x;
        this.y = other.y;
        this.direction = other.direction;
        return this;
    }

    rotateAround(centre: Vector): Point {
        const x = this.x - centre.x, y = this.y - centre.y;
        const cos = Math.cos(this.direction), sin = Math.sin(this.direction);
        this.x = x * cos - y * sin + centre.x;
        this.y = x * sin + y * cos + centre.y;
        return this;
    }
}
