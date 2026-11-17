import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { DeadBodies } from './DeadBodies';
import { Entity, EntityKind } from '../../core/Entity';
import { DYING, FALLING_BODY_X } from '../../core/factories/EnemyFactory';
import { Level } from '../../core/level/Level';
import { Systems } from '../../core/systems/System';
import { TEXTURE_ZOMBIE_DEATH } from '../../core/render/textures';
import { Point } from '../../lib/geometry/Point';

const SPREAD_POOL_X: f64 = DYING.frames[DYING.frames.length - 1].x;

function freshLevel(): Level {
    return new Level(new Systems());
}

function bodiesIn(level: Level): Entity[] {
    const bodies: Entity[] = [];
    const entities = level.getEntities();
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === EntityKind.DEAD_ZOMBIE) bodies.push(entities[i]);
    }
    return bodies;
}

describe('DeadBodies', () => {
    test('places bodies where zombies fell and recycles the oldest beyond its cap', () => {
        const level = freshLevel();
        const bodies = new DeadBodies(level);
        for (let i = 0; i < 70; i++) {
            bodies.place(new Point(<f64>i, 0, 0));
        }
        const placed = bodiesIn(level);
        expect(placed.length).equal(64);
        expect(placed[0].pos.x).equal(64);
        expect(placed[5].pos.x).equal(69);
        expect(placed[6].pos.x).equal(6);
    });

    test('draws a new body textured from the very first frame, never as an untextured box', () => {
        const level = freshLevel();
        const bodies = new DeadBodies(level);
        bodies.place(new Point(0, 0, 0));
        const texture = bodiesIn(level)[0].components.material!.texture;
        expect(texture).notNull();
        expect(texture!.id).equal(TEXTURE_ZOMBIE_DEATH);
        expect(texture!.sourcePos.x).equal(FALLING_BODY_X);
    });

    test('lays each body facing the way its zombie was heading', () => {
        const level = freshLevel();
        const bodies = new DeadBodies(level);
        bodies.place(new Point(10, 20, 1.2));
        const body = bodiesIn(level)[0];
        expect(body.pos.x).equal(10);
        expect(body.pos.y).equal(20);
        expect(body.pos.direction).equal(1.2);
    });

    test('plays the death from the falling body every time a body is placed, even a recycled one', () => {
        const level = freshLevel();
        const bodies = new DeadBodies(level);
        bodies.place(new Point(0, 0, 0));
        const body = bodiesIn(level)[0];
        const texture = body.components.material!.texture!;

        body.update(0.1);
        expect(texture.sourcePos.x).equal(FALLING_BODY_X);
        body.update(DYING.animationTime);
        expect(texture.sourcePos.x).equal(SPREAD_POOL_X);

        for (let i = 0; i < 64; i++) {
            bodies.place(new Point(<f64>i, 0, 0));
        }
        body.update(0.1);
        expect(texture.sourcePos.x).equal(FALLING_BODY_X);
    });
});
