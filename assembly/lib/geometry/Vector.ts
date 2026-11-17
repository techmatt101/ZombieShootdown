export class Vector {
    constructor(public x: f64 = 0, public y: f64 = 0) {}

    set(x: f64, y: f64): Vector {
        this.x = x;
        this.y = y;
        return this;
    }

    copy(other: Vector): Vector {
        this.x = other.x;
        this.y = other.y;
        return this;
    }

    reset(): Vector {
        this.x = 0;
        this.y = 0;
        return this;
    }

    add(other: Vector): Vector {
        this.x += other.x;
        this.y += other.y;
        return this;
    }

    sub(other: Vector): Vector {
        this.x -= other.x;
        this.y -= other.y;
        return this;
    }

    scale(n: f64): Vector {
        this.x *= n;
        this.y *= n;
        return this;
    }

    reverse(): Vector {
        this.x = -this.x;
        this.y = -this.y;
        return this;
    }

    traject(speed: f64, direction: f64): Vector {
        this.x += speed * Math.cos(direction);
        this.y += speed * Math.sin(direction);
        return this;
    }

    equals(other: Vector): bool {
        return this.x === other.x && this.y === other.y;
    }

    dot(other: Vector): f64 {
        return this.x * other.x + this.y * other.y;
    }

    length(): f64 {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    distanceTo(other: Vector): f64 {
        return Math.hypot(other.x - this.x, other.y - this.y);
    }

    normalize(): Vector {
        const length = this.length();
        if (length > 0) {
            this.x /= length;
            this.y /= length;
        }
        return this;
    }
}
