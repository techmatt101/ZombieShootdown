import { describe, expect, it } from 'vitest';
import type { Entity } from 'apparatus/sim/core/Entity';
import { Level } from 'apparatus/sim/core/level/Level';
import { Systems } from 'apparatus/sim/core/Systems';
import { Point } from 'apparatus/sim/geometry/Point';
import { ZsTexture, spriteOf } from '../../contract/sprites/zsSprites';
import { DYING } from '../entities/zombies';
import { ZsKind } from '../entities/zsEntity';
import { DeadBodies } from './DeadBodies';

const FALLING_BODY = spriteOf(ZsTexture.ZOMBIE_DEATH, 0);
const SPREAD_POOL = DYING.frames[DYING.frames.length - 1].sprite;

function freshLevel() : Level {
    return new Level(new Systems<Entity>());
}

function bodiesIn(level : Level) : Entity[] {
    const bodies : Entity[] = [];
    const entities = level.getEntities();
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === ZsKind.DEAD_ZOMBIE) bodies.push(entities[i]);
    }
    return bodies;
}

describe('DeadBodies', () => {
    it('places bodies where zombies fell and recycles the oldest beyond its cap', () => {
        const level = freshLevel();
        const bodies = new DeadBodies(level);
        for (let i = 0; i < 70; i++) {
            bodies.place(new Point(i, 0, 0));
        }
        const placed = bodiesIn(level);
        expect(placed.length).toBe(64);
        expect(placed[0].pos.x).toBe(64);
        expect(placed[5].pos.x).toBe(69);
        expect(placed[6].pos.x).toBe(6);
    });

    it('draws a new body with its sprite from the very first frame, never as a black box', () => {
        const level = freshLevel();
        const bodies = new DeadBodies(level);
        bodies.place(new Point(0, 0, 0));
        expect(bodiesIn(level)[0].components.material!.sprite).toBe(FALLING_BODY);
    });

    it('lays each body facing the way its zombie was heading', () => {
        const level = freshLevel();
        const bodies = new DeadBodies(level);
        bodies.place(new Point(10, 20, 1.2));
        const body = bodiesIn(level)[0];
        expect(body.pos.x).toBe(10);
        expect(body.pos.y).toBe(20);
        expect(body.pos.direction).toBe(1.2);
    });

    it('plays the death from the falling body every time a body is placed, even a recycled one', () => {
        const level = freshLevel();
        const bodies = new DeadBodies(level);
        bodies.place(new Point(0, 0, 0));
        const body = bodiesIn(level)[0];
        const material = body.components.material!;

        body.update(0.1);
        expect(material.sprite).toBe(FALLING_BODY);
        body.update(DYING.animationTime);
        expect(material.sprite).toBe(SPREAD_POOL);

        for (let i = 0; i < 64; i++) {
            bodies.place(new Point(i, 0, 0));
        }
        body.update(0.1);
        expect(material.sprite).toBe(FALLING_BODY);
    });
});
