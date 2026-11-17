import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { System, Systems } from './System';
import { LogicSystem } from './LogicSystem';
import { Entity, EntityKind } from '../Entity';
import { Level } from '../level/Level';
import { Movement } from '../components/Movement';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';

class RecordingSystem extends System {
    added: Entity[] = [];
    updates: i32 = 0;

    add(entity: Entity): void {
        this.added.push(entity);
    }

    update(dt: f64): void {
        this.updates++;
    }
}

describe('Systems and Level', () => {
    test('registers entities added to a level with every scheduled system', () => {
        const systems = new Systems();
        const first = new RecordingSystem(), second = new RecordingSystem();
        systems.schedule(first);
        systems.schedule(second);
        const level = new Level(systems);
        const entity = new Entity(EntityKind.NONE, new Point(0, 0, 0), new Box(1, 1));
        level.addEntity(entity);
        expect(level.getEntities().length).equal(1);
        expect(level.getEntities()[0] === entity).equal(true);
        expect(first.added.length).equal(1);
        expect(first.added[0] === entity).equal(true);
        expect(second.added.length).equal(1);
        expect(second.added[0] === entity).equal(true);
        systems.update(1);
        expect<i32[]>([first.updates, second.updates]).equal([1, 1]);
    });

    test('updates every entity through the logic system', () => {
        const logic = new LogicSystem();
        const entity = new Entity(EntityKind.NONE, new Point(0, 0, 0), new Box(1, 1));
        const movement = entity.addComponent(new Movement(entity.pos, 10, 1));
        entity.build();
        movement.direction.set(1, 0);
        logic.add(entity);
        logic.update(1);
        expect(entity.pos.x).closeTo(10, 0.005);
    });
});
