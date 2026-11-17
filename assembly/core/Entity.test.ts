import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Component, ComponentDirectory, Entity, EntityKind, isOn } from './Entity';
import { Movement } from './components/Movement';
import { Box } from '../lib/geometry/Box';
import { Point } from '../lib/geometry/Point';

class Probe extends Component {
    updates: f64[] = [];
    resets: i32 = 0;
    builds: i32 = 0;

    constructor() {
        super();
        this.active = false;
    }

    update(dt: f64): void {
        this.updates.push(dt);
    }

    reset(): void {
        this.resets++;
    }

    build(components: ComponentDirectory): void {
        this.builds++;
    }
}

function entity(): Entity {
    return new Entity(EntityKind.NONE, new Point(5, 6, 0), new Box(10, 10));
}

describe('Entity', () => {
    test('shares its position with its geometry', () => {
        const subject = entity();
        subject.pos.set(20, 30);
        expect(subject.geometry.pos === subject.pos).equal(true);
    });

    test('returns added components and finds them by type and by key', () => {
        const subject = entity();
        const movement = subject.addComponent(new Movement(subject.pos));
        expect(subject.components.movement).notNull();
        expect(subject.components.movement === movement).equal(true);
        expect(subject.components.health).isNull();
    });

    test('activates components on build and only updates active ones while the entity is active', () => {
        const subject = entity();
        const probe = subject.addComponent(new Probe());
        subject.update(1);
        expect<f64[]>(probe.updates).equal([]);
        subject.build();
        subject.update(2);
        expect<f64[]>(probe.updates).equal([2]);
        subject.active = false;
        subject.update(3);
        expect<f64[]>(probe.updates).equal([2]);
    });

    test('only reports active components while the entity itself is active', () => {
        const subject = entity();
        subject.addComponent(new Movement(subject.pos));
        expect(isOn(subject, subject.components.movement)).equal(true);
        subject.active = false;
        expect(isOn(subject, subject.components.movement)).equal(false);
    });

    test('reactivates and resets every component when reused', () => {
        const subject = entity();
        const probe = subject.addComponent(new Probe());
        subject.active = false;
        subject.reset();
        expect(subject.active).equal(true);
        expect(probe.resets).equal(1);
    });
});
