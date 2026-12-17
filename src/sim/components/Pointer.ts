import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { Camera } from 'apparatus/sim/view/Camera';
import { InputState } from 'apparatus/sim/input/InputState';

const MIN_VISIBLE_AIM_DISTANCE : number = 10;

export class Pointer extends Component {
    isShown : boolean = false;
    private pos : Vector;
    private input : InputState;
    private camera : Camera;

    constructor(pos : Vector, input : InputState, camera : Camera) {
        super();
        this.pos = pos;
        this.input = input;
        this.camera = camera;
    }

    update(dt : number) : void {
        const target = this.camera.target;
        if (target !== null) this.pos.copy(target);
        const aim = this.input.directionCoordinates;
        this.pos.add(aim);
        this.isShown = Math.abs(aim.x) > MIN_VISIBLE_AIM_DISTANCE || Math.abs(aim.y) > MIN_VISIBLE_AIM_DISTANCE;
    }

    build(components : ComponentDirectory) : void {
        components.toGameSlot(this);
    }
}
