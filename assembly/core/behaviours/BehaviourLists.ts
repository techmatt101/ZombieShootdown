import { exchange } from './Behaviour';
import { DamageCollisionBehaviour } from './DamageCollisionBehaviour';
import { DoorInteractionBehaviour } from './DoorInteractionBehaviour';

export class CollisionBehaviourList {
    zombieDamage: DamageCollisionBehaviour | null = null;
    playerDamage: DamageCollisionBehaviour | null = null;

    testAgainst(their: CollisionBehaviourList): void {
        exchange<f64>(this.zombieDamage, their.zombieDamage);
        exchange<f64>(this.playerDamage, their.playerDamage);
    }
}

export class InteractionBehaviourList {
    openDoor: DoorInteractionBehaviour | null = null;

    testAgainst(their: InteractionBehaviourList): void {
        exchange<Entity>(this.openDoor, their.openDoor);
    }
}

import { Entity } from '../Entity';
