import { Vector } from './Vector';

export class Box {
    constructor(public width: f64, public height: f64, public pos: Vector = new Vector()) {}

    get left(): f64 {
        return this.pos.x - this.width / 2;
    }

    get right(): f64 {
        return this.pos.x + this.width / 2;
    }

    get top(): f64 {
        return this.pos.y - this.height / 2;
    }

    get bottom(): f64 {
        return this.pos.y + this.height / 2;
    }
}
