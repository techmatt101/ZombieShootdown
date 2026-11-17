import { Entity } from '../Entity';
import { System } from './System';

export class LogicSystem extends System {
    private entities: Entity[] = [];

    add(entity: Entity): void {
        this.entities.push(entity);
    }

    update(dt: f64): void {
        const entities = this.entities;
        for (let i = 0; i < entities.length; i++) {
            unchecked(entities[i]).update(dt);
        }
    }
}
