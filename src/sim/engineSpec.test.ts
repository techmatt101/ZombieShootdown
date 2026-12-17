import { describe, expect, it } from 'vitest';
import { Entity, isOn } from 'apparatus/sim/core/Entity';
import { Component } from 'apparatus/sim/core/components/Component';
import type { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { Level } from 'apparatus/sim/core/level/Level';
import { Systems } from 'apparatus/sim/core/Systems';
import type { ISystem } from 'apparatus/sim/core/systems/ISystem';
import { LogicSystem } from 'apparatus/sim/core/systems/LogicSystem';
import { Box } from 'apparatus/sim/geometry/Box';
import { Point } from 'apparatus/sim/geometry/Point';
import { ZsKind, zsEntity } from './entities/zsEntity';
import { slotsOf } from './ZsSlots';

const CLOSE_DIGITS = 2;

class RecordingSystem implements ISystem<Entity> {
    added : Entity[] = [];
    updates = 0;

    add(entity : Entity) : void {
        this.added.push(entity);
    }

    update(dt : number) : void {
        this.updates++;
    }
}

class Probe extends Component {
    updates : number[] = [];
    resets = 0;
    builds = 0;

    constructor() {
        super();
        this.active = false;
    }

    update(dt : number) : void {
        this.updates.push(dt);
    }

    reset() : void {
        this.resets++;
    }

    build(components : ComponentDirectory) : void {
        this.builds++;
    }
}

function entity() : Entity {
    return zsEntity(ZsKind.NONE, new Point(5, 6, 0), new Box(10, 10));
}

describe('Systems and Level', () => {
    it('registers entities added to a level with every scheduled system', () => {
        const systems = new Systems<Entity>();
        const first = new RecordingSystem(), second = new RecordingSystem();
        systems.schedule(first);
        systems.schedule(second);
        const level = new Level(systems);
        const subject = entity();
        level.addEntity(subject);
        expect(level.getEntities().length).toBe(1);
        expect(level.getEntities()[0] === subject).toBe(true);
        expect(first.added.length).toBe(1);
        expect(first.added[0] === subject).toBe(true);
        expect(second.added.length).toBe(1);
        expect(second.added[0] === subject).toBe(true);
        systems.update(1);
        expect([first.updates, second.updates]).toEqual([1, 1]);
    });

    it('updates every entity through the logic system', () => {
        const logic = new LogicSystem();
        const subject = zsEntity(ZsKind.NONE, new Point(0, 0, 0), new Box(1, 1));
        const movement = subject.addComponent(new Movement(subject.pos, 10, 1));
        subject.build();
        movement.direction.set(1, 0);
        logic.add(subject);
        logic.update(1);
        expect(subject.pos.x).toBeCloseTo(10, CLOSE_DIGITS);
    });
});

describe('Entity', () => {
    it('shares its position with its geometry', () => {
        const subject = entity();
        subject.pos.set(20, 30);
        expect(subject.geometry.pos === subject.pos).toBe(true);
    });

    it('returns added components and finds them in its directory and its ZS slots', () => {
        const subject = entity();
        const movement = subject.addComponent(new Movement(subject.pos));
        expect(subject.components.movement).not.toBeNull();
        expect(subject.components.movement === movement).toBe(true);
        expect(slotsOf(subject).health).toBeNull();
    });

    it('activates components on build and only updates active ones while the entity is active', () => {
        const subject = entity();
        const probe = subject.addComponent(new Probe());
        subject.update(1);
        expect(probe.updates).toEqual([]);
        subject.build();
        subject.update(2);
        expect(probe.updates).toEqual([2]);
        subject.active = false;
        subject.update(3);
        expect(probe.updates).toEqual([2]);
    });

    it('only reports active components while the entity itself is active', () => {
        const subject = entity();
        subject.addComponent(new Movement(subject.pos));
        expect(isOn(subject, subject.components.movement)).toBe(true);
        subject.active = false;
        expect(isOn(subject, subject.components.movement)).toBe(false);
    });

    it('reactivates and resets every component when reused', () => {
        const subject = entity();
        const probe = subject.addComponent(new Probe());
        subject.active = false;
        subject.reset();
        expect(subject.active).toBe(true);
        expect(probe.resets).toBe(1);
    });
});
