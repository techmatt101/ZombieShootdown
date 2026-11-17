import { Entity, isOn } from '../Entity';
import { System } from './System';
import { TileMap } from '../../world/TileMap';

const THINKS_PER_FRAME: i32 = 8;

export class AISystem extends System {
    private entities: Entity[] = [];
    private tileMap: TileMap;
    private nextIndex: i32 = 0;

    constructor(tileMap: TileMap) {
        super();
        this.tileMap = tileMap;
    }

    add(entity: Entity): void {
        if (entity.components.ai !== null) this.entities.push(entity);
    }

    update(dt: f64): void {
        const entities = this.entities;
        let thinks = 0;
        for (let visited = 0; visited < entities.length && thinks < THINKS_PER_FRAME; visited++) {
            const entity = unchecked(entities[this.nextIndex]);
            this.nextIndex = (this.nextIndex + 1) % entities.length;
            const ai = entity.components.ai;
            if (isOn(entity, ai)) {
                ai!.brain.think(this.tileMap);
                thinks++;
            }
        }
    }
}
