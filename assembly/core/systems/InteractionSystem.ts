import { Entity, isOn } from '../Entity';
import { System } from './System';
import { distanceToBox } from '../../lib/geometry/overlap';

export class InteractionSystem extends System {
    private interactors: Entity[] = [];
    private interactables: Entity[] = [];

    add(entity: Entity): void {
        if (entity.components.interactor !== null) this.interactors.push(entity);
        if (entity.components.interactable !== null) this.interactables.push(entity);
    }

    update(dt: f64): void {
        const interactors = this.interactors;
        for (let i = 0; i < interactors.length; i++) {
            const actor = unchecked(interactors[i]);
            const interactor = actor.components.interactor;
            if (!isOn(actor, interactor)) continue;
            const target = this.nearestInReach(actor, interactor!.reach);
            interactor!.target = target;
            if (interactor!.wantsToInteract && target !== null) {
                interactor!.behaviours.testAgainst(target.components.interactable!.behaviours);
            }
        }
    }

    private nearestInReach(actor: Entity, reach: f64): Entity | null {
        const interactables = this.interactables;
        let nearest: Entity | null = null;
        let nearestDistance = reach;
        for (let i = 0; i < interactables.length; i++) {
            const candidate = unchecked(interactables[i]);
            if (!isOn(candidate, candidate.components.interactable)) continue;
            const distance = distanceToBox(candidate.geometry, actor.pos);
            if (distance <= nearestDistance) {
                nearestDistance = distance;
                nearest = candidate;
            }
        }
        return nearest;
    }
}
