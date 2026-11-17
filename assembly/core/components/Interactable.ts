import { Component, ComponentDirectory } from '../Entity';
import { InteractionBehaviourList } from '../behaviours/BehaviourLists';

export class Interactable extends Component {
    behaviours: InteractionBehaviourList = new InteractionBehaviourList();

    build(components: ComponentDirectory): void {
        components.interactable = this;
    }
}
