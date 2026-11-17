import { Component, ComponentDirectory } from '../Entity';
import { Brain } from '../ai/Brain';
import { DebugShapes } from '../render/DebugShapes';

export class AI extends Component {
    brain: Brain;

    constructor(brain: Brain) {
        super();
        this.brain = brain;
    }

    update(dt: f64): void {
        this.brain.update(dt);
    }

    reset(): void {
        this.brain.reset();
    }

    drawDebug(debug: DebugShapes): void {
        this.brain.drawDebug(debug);
    }

    build(components: ComponentDirectory): void {
        components.ai = this;
    }
}
