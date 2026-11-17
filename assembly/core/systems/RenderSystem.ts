import { Entity } from '../Entity';
import { System } from './System';

export class RenderSystem extends System {
    entities: Entity[] = [];

    add(entity: Entity): void {
        if (entity.components.material === null) return;
        const entities = this.entities;
        entities.push(entity);
        const z = entity.components.material!.zIndex;
        let at = entities.length - 1;
        while (at > 0 && unchecked(entities[at - 1]).components.material!.zIndex > z) {
            unchecked(entities[at] = entities[at - 1]);
            at--;
        }
        unchecked(entities[at] = entity);
    }

    update(dt: f64): void {
    }
}
