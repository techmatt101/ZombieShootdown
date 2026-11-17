import { Entity } from '../Entity';

export abstract class System {
    abstract add(entity: Entity): void;
    abstract update(dt: f64): void;
}

export class Systems {
    private systems: System[] = [];

    schedule(system: System): void {
        this.systems.push(system);
    }

    add(entity: Entity): void {
        const systems = this.systems;
        for (let i = 0; i < systems.length; i++) {
            unchecked(systems[i]).add(entity);
        }
    }

    update(dt: f64): void {
        const systems = this.systems;
        for (let i = 0; i < systems.length; i++) {
            unchecked(systems[i]).update(dt);
        }
    }
}
