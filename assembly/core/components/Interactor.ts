import { Component, ComponentDirectory, Entity } from '../Entity';
import { InteractionBehaviourList } from '../behaviours/BehaviourLists';
import { InputAction, InputState } from '../../lib/InputState';
import { TILE_SIZE } from '../../world/constants';

export class Interactor extends Component {
    reach: f64 = TILE_SIZE;
    behaviours: InteractionBehaviourList = new InteractionBehaviourList();
    target: Entity | null = null;
    wantsToInteract: bool = false;
    private input: InputState;
    private wasHoldingInteract: bool = false;

    constructor(input: InputState) {
        super();
        this.input = input;
    }

    update(dt: f64): void {
        const isHoldingInteract = this.input.isKeyDown(InputAction.INTERACT);
        this.wantsToInteract = isHoldingInteract && !this.wasHoldingInteract;
        this.wasHoldingInteract = isHoldingInteract;
    }

    build(components: ComponentDirectory): void {
        components.interactor = this;
    }
}
