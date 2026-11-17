import { Component, ComponentDirectory } from '../Entity';
import { Camera } from '../../lib/Camera';
import { InputState } from '../../lib/InputState';
import { Vector } from '../../lib/geometry/Vector';

const MIN_VISIBLE_AIM_DISTANCE: f64 = 10;

export class Pointer extends Component {
    isShown: bool = false;
    private pos: Vector;
    private input: InputState;
    private camera: Camera;

    constructor(pos: Vector, input: InputState, camera: Camera) {
        super();
        this.pos = pos;
        this.input = input;
        this.camera = camera;
    }

    update(dt: f64): void {
        const target = this.camera.target;
        if (target !== null) this.pos.copy(target);
        const aim = this.input.directionCoordinates;
        this.pos.add(aim);
        this.isShown = Math.abs(aim.x) > MIN_VISIBLE_AIM_DISTANCE || Math.abs(aim.y) > MIN_VISIBLE_AIM_DISTANCE;
    }

    build(components: ComponentDirectory): void {
        components.pointer = this;
    }
}
