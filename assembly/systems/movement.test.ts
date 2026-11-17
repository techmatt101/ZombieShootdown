import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { KIND_ZOMBIE, createEntity, facing, posX, posY } from '../entities/store';
import { addMovement, moveX, moveY, stepStartX, stepStartY } from '../entities/components';
import { moveEntity } from './movement';
import { freshLevel, openRoom } from '../testing/level';

function mover(speed: f64, friction: f64): i32 {
    freshLevel(openRoom(4));
    const id = createEntity(KIND_ZOMBIE, 100, 100, 10, 10);
    addMovement(id, speed, friction);
    return id;
}

describe('movement', () => {
    test('moves along its direction at its speed regardless of direction length', () => {
        const id = mover(10, 1);
        moveX[id] = 30;
        moveY[id] = 40;
        moveEntity(id, 2);
        expect(posX[id]).closeTo(112, 1e-9);
        expect(posY[id]).closeTo(116, 1e-9);
    });

    test('keeps moving along its facing when it has no friction', () => {
        const id = mover(80, 0);
        facing[id] = Math.PI / 2;
        moveEntity(id, 0.5);
        expect(posX[id]).closeTo(100, 1e-9);
        expect(posY[id]).closeTo(140, 1e-9);
    });

    test('remembers where each step started, so fast movers can be traced along their path', () => {
        const id = mover(80, 0);
        moveEntity(id, 1);
        expect(stepStartX[id]).equal(100);
        moveEntity(id, 1);
        expect(stepStartX[id]).equal(180);
        expect(stepStartY[id]).equal(100);
    });

    test('stays put without a direction when friction holds it', () => {
        const id = mover(30, 1);
        moveEntity(id, 1);
        expect(posX[id]).equal(100);
        expect(posY[id]).equal(100);
    });
});
