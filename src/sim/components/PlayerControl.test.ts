import { describe, expect, it } from 'vitest';
import type { Entity } from 'apparatus/sim/core/Entity';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { Box } from 'apparatus/sim/geometry/Box';
import { Point } from 'apparatus/sim/geometry/Point';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { InputState } from 'apparatus/sim/input/InputState';
import { Pool, PoolFactory } from 'apparatus/sim/util/Pool';
import { Camera } from 'apparatus/sim/view/Camera';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS, ZsAction } from '../../contract/input/ZsAction';
import { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import { spawnPointer } from '../entities/pointer';
import { giveGun, spawnGun } from '../entities/weapons';
import { ZsKind, zsEntity } from '../entities/zsEntity';
import { slotsOf } from '../ZsSlots';
import { Gun } from './Gun';
import { PlayerControl } from './PlayerControl';
import { WeaponHolder } from './WeaponHolder';

const CLOSE_DIGITS = 2;

let createdBullets : Entity[] = [];

class CountingBulletFactory extends PoolFactory<Entity> {
    create() : Entity {
        const bullet = zsEntity(ZsKind.BULLET, new Point(0, 0, 0), new Box(8, 5));
        createdBullets.push(bullet);
        return bullet;
    }
}

class RecordingGun extends Gun {
    attacks = 0;

    attack() : void {
        this.attacks++;
    }
}

interface ControlledPlayer {
    input : InputState;
    player : Entity;
    movement : Movement;
    control : PlayerControl;
}

function zsInput() : InputState {
    return new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS);
}

function controlledPlayer() : ControlledPlayer {
    const input = zsInput();
    const player = zsEntity(ZsKind.PLAYER, new Point(0, 0, 0), new Box(48, 48));
    const movement = player.addComponent(new Movement(player.pos, 10, 1));
    const control = player.addComponent(new PlayerControl(player, input));
    player.build();
    return { input, player, movement, control };
}

function holdFire(input : InputState) : void {
    const frame = new ZsInputFrame();
    frame.hold(ZsAction.FIRE, true);
    input.take(frame);
}

describe('PlayerControl', () => {
    it('steers movement from input and faces the aim direction', () => {
        const subject = controlledPlayer();
        subject.input.movementCoordinates.set(1, 0);
        subject.input.directionCoordinates.set(0, 5);
        subject.control.update(1);
        expect(subject.movement.direction.x).toBe(1);
        expect(subject.movement.direction.y).toBe(0);
        expect(subject.player.pos.direction).toBeCloseTo(Math.PI / 2, CLOSE_DIGITS);
    });

    it('keeps facing the same way when there is no aim input', () => {
        const subject = controlledPlayer();
        subject.player.pos.direction = 1.2;
        subject.control.update(1);
        expect(subject.player.pos.direction).toBe(1.2);
    });

    it('fires a held weapon while the fire action is held', () => {
        const subject = controlledPlayer();
        const player = subject.player;
        const gun = new RecordingGun(new Point(0, 0, 0), new Pool<Entity>(new CountingBulletFactory()));
        gun.placementOffset.set(0, 0);
        player.addComponent(new WeaponHolder(player.pos, gun));
        player.build();
        subject.control.update(1);
        holdFire(subject.input);
        subject.control.update(1);
        expect(gun.attacks).toBe(1);
    });

    it('can be handed to another entity', () => {
        const subject = controlledPlayer();
        const other = zsEntity(ZsKind.NONE, new Point(0, 0, 0), new Box(1, 1));
        const otherMovement = other.addComponent(new Movement(other.pos));
        other.build();
        subject.control.setEntity(other);
        subject.input.movementCoordinates.set(0, 1);
        subject.control.update(1);
        expect(otherMovement.direction.x).toBe(0);
        expect(otherMovement.direction.y).toBe(1);
    });
});

describe('Pointer', () => {
    it('sits at the aim point and only shows once aiming away from the player', () => {
        const camera = new Camera(new Vector(600, 300));
        camera.setTarget(new Vector(100, 100));
        const input = zsInput();
        const pointer = spawnPointer(input, camera);
        const pointerControl = slotsOf(pointer).pointer!;

        input.directionCoordinates.set(3, 0);
        pointerControl.update(1);
        expect(pointerControl.isShown).toBe(false);

        input.directionCoordinates.set(50, -20);
        pointerControl.update(1);
        expect(pointer.pos.x).toBe(150);
        expect(pointer.pos.y).toBe(80);
        expect(pointerControl.isShown).toBe(true);
    });

    it('is not part of the lit world, so the GPU never draws it', () => {
        const pointer = spawnPointer(zsInput(), new Camera(new Vector(600, 300)));
        expect(pointer.components.material).toBeNull();
    });
});

describe('giveGun', () => {
    it('arms an entity with a gun that fires bullets from the pool', () => {
        createdBullets = [];
        const pool = new Pool<Entity>(new CountingBulletFactory());
        const player = zsEntity(ZsKind.PLAYER, new Point(0, 0, 0), new Box(48, 48));
        giveGun(player, slotsOf(spawnGun(pool)).gun!);
        slotsOf(player).weaponHolder!.attack();
        expect(createdBullets.length).toBe(1);
    });
});
