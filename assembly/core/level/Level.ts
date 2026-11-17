import { Entity } from '../Entity';
import { Systems } from '../systems/System';

export class Level {
    private entities: Entity[] = [];
    private systems: Systems;

    constructor(systems: Systems) {
        this.systems = systems;
    }

    getEntities(): Entity[] {
        return this.entities;
    }

    addEntity(entity: Entity): void {
        this.entities.push(entity);
        this.systems.add(entity);
    }
}
