import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { KIND_BULLET, alive, entityBound, facing, kind, posX, posY } from '../entities/store';
import { animationStep, intensity, moveX, moveY } from '../entities/components';
import { spawnZombie } from '../entities/factories';
import { INPUT_AIM_X, INPUT_AIM_Y, INPUT_FIRE, INPUT_INTERACT, INPUT_MOVE_X, INPUT_MOVE_Y, input } from '../game/input';
import { game } from '../game/state';
import { spawnPlayerRig } from '../game/session';
import { controlEntity, coolDownGun, holdGun, isPointerShown, placePointer, pointerX, pointerY, wantsInteraction } from './control';
import { freshLevel, openRoom } from '../testing/level';

function playerInRoom(): void {
    freshLevel(openRoom(30));
    spawnPlayerRig(300, 300);
}

function bulletCount(): i32 {
    let count = 0;
    for (let id = 0; id < entityBound(); id++) {
        if (alive[id] && kind[id] === KIND_BULLET) count++;
    }
    return count;
}

describe('player control', () => {
    test('steers movement from input and faces the aim direction', () => {
        playerInRoom();
        input[INPUT_MOVE_X] = 1;
        input[INPUT_MOVE_Y] = -1;
        input[INPUT_AIM_X] = 0;
        input[INPUT_AIM_Y] = 50;
        controlEntity();
        expect(moveX[game.player]).equal(1);
        expect(moveY[game.player]).equal(-1);
        expect(facing[game.player]).closeTo(Math.PI / 2, 1e-9);
    });

    test('keeps facing the same way when there is no aim input', () => {
        playerInRoom();
        facing[game.player] = 1.2;
        controlEntity();
        expect(facing[game.player]).equal(1.2);
    });

    test('fires a bullet from the gun while fire is held, then waits out its cooldown', () => {
        playerInRoom();
        input[INPUT_FIRE] = 1;
        controlEntity();
        expect(bulletCount()).equal(1);
        coolDownGun(1);
        controlEntity();
        expect(bulletCount()).equal(1);
        coolDownGun(0.6);
        controlEntity();
        expect(bulletCount()).equal(2);
    });

    test('flashes and plays the firing frames each time the gun actually fires', () => {
        playerInRoom();
        input[INPUT_FIRE] = 1;
        controlEntity();
        expect(intensity[game.muzzleFlash]).greaterThan(0);
        expect(animationStep[game.player]).equal(-1);
    });

    test('holds the gun in front of the player, facing the same way', () => {
        playerInRoom();
        facing[game.player] = Math.PI;
        holdGun();
        expect(posX[game.gun]).closeTo(268, 1e-9);
        expect(posY[game.gun]).closeTo(300, 1e-9);
        expect(facing[game.gun]).equal(Math.PI);
    });

    test('can be handed to another entity, which then never fires the player gun', () => {
        playerInRoom();
        const zombie = spawnZombie(500, 500, game.random);
        game.controlled = zombie;
        input[INPUT_MOVE_X] = 1;
        input[INPUT_FIRE] = 1;
        controlEntity();
        expect(moveX[zombie]).equal(1);
        expect(bulletCount()).equal(0);
    });

    test('only wants to interact on the frame the key goes down', () => {
        playerInRoom();
        input[INPUT_INTERACT] = 1;
        controlEntity();
        expect(wantsInteraction()).equal(true);
        controlEntity();
        expect(wantsInteraction()).equal(false);
        input[INPUT_INTERACT] = 0;
        controlEntity();
        input[INPUT_INTERACT] = 1;
        controlEntity();
        expect(wantsInteraction()).equal(true);
    });
});

describe('pointer', () => {
    test('sits at the aim point and only shows once aiming away from the player', () => {
        playerInRoom();
        input[INPUT_AIM_X] = 5;
        input[INPUT_AIM_Y] = -5;
        placePointer();
        expect(isPointerShown).equal(false);
        input[INPUT_AIM_X] = 80;
        placePointer();
        expect(isPointerShown).equal(true);
        expect(pointerX).equal(380);
        expect(pointerY).equal(295);
    });
});
