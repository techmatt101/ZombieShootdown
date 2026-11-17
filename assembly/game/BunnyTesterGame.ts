import { Entity } from '../core/Entity';
import { Level } from '../core/level/Level';
import { Systems } from '../core/systems/System';
import { LogicSystem } from '../core/systems/LogicSystem';
import { CollisionSystem } from '../core/systems/CollisionSystem';
import { spawnBunny } from '../core/factories/BunnyFactory';
import { Scene } from './Scene';

export class BunnyTesterGame extends Scene {
    systems: Systems = new Systems();
    level!: Level;

    constructor(screenCentreX: f64, screenCentreY: f64) {
        super(screenCentreX, screenCentreY);
        this.systems.schedule(new LogicSystem());
        this.systems.schedule(new CollisionSystem());
        this.systems.schedule(this.renderSystem);
        this.level = new Level(this.systems);
    }

    entities(): Entity[] {
        return this.level.getEntities();
    }

    addBunnies(count: i32): void {
        for (let i = 0; i < count; i++) {
            this.level.addEntity(spawnBunny());
        }
    }

    update(dt: f64): void {
        this.systems.update(dt);
    }
}
