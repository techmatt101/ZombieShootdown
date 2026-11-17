import { Component, ComponentDirectory } from '../Entity';
import { Vector } from '../../lib/geometry/Vector';

export class ShadowCaster extends Component {
    constructor(public pos: Vector, public radius: f64) {
        super();
    }

    build(components: ComponentDirectory): void {
        components.shadowCaster = this;
    }
}
