import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Interactor } from 'apparatus/sim/core/components/Interactor';
import { InputState } from 'apparatus/sim/input/InputState';
import { ZsAction } from '../../contract/input/ZsAction';

export class InteractKey extends Component {
    private interactor : Interactor;
    private input : InputState;
    private wasHoldingInteract : boolean = false;

    constructor(interactor : Interactor, input : InputState) {
        super();
        this.interactor = interactor;
        this.input = input;
        interactor.wantsToInteract = false;
    }

    update(dt : number) : void {
        const isHoldingInteract = this.input.isKeyDown(ZsAction.INTERACT);
        this.interactor.wantsToInteract = isHoldingInteract && !this.wasHoldingInteract;
        this.wasHoldingInteract = isHoldingInteract;
    }

    build(components : ComponentDirectory) : void {
        components.toGameSlot(this);
    }
}
