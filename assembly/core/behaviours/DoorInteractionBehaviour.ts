import { Behaviour } from './Behaviour';
import { Entity } from '../Entity';
import { Door } from '../components/Door';

export class DoorInteractionBehaviour extends Behaviour<Entity> {
    private opener: Entity | null = null;
    private door: Door | null = null;

    openDoorsAs(opener: Entity): DoorInteractionBehaviour {
        this.opener = opener;
        this.dominant = true;
        return this;
    }

    beOpenedBy(door: Door): DoorInteractionBehaviour {
        this.door = door;
        this.passive = true;
        return this;
    }

    action(opposing: Behaviour<Entity>): void {
        const opener = this.opener;
        if (opener !== null) opposing.reaction(opener);
    }

    reaction(opener: Entity): void {
        const door = this.door;
        if (door !== null) door.toggle(opener);
    }
}
