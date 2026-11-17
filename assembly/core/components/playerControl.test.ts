import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Gun } from './Gun';
import { InputControl } from './InputControl';
import { Movement } from './Movement';
import { WeaponHolder } from './WeaponHolder';
import { Entity, EntityKind } from '../Entity';
import { spawnPointer } from '../factories/InterfaceFactory';
import { giveGun, spawnGun } from '../factories/WeaponFactory';
import { Camera } from '../../lib/Camera';
import { InputAction, InputState } from '../../lib/InputState';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Pool, PoolFactory } from '../../lib/Pool';

const CLOSE: f64 = 0.005;

let createdBullets: Entity[] = [];

class CountingBulletFactory extends PoolFactory<Entity> {
    create(): Entity {
        const bullet = new Entity(EntityKind.BULLET, new Point(0, 0, 0), new Box(8, 5));
        createdBullets.push(bullet);
        return bullet;
    }
}

class RecordingGun extends Gun {
    attacks: i32 = 0;

    attack(): void {
        this.attacks++;
    }
}

class ControlledPlayer {
    constructor(public input: InputState, public player: Entity, public movement: Movement, public control: InputControl) {}
}

function controlledPlayer(): ControlledPlayer {
    const input = new InputState();
    const player = new Entity(EntityKind.PLAYER, new Point(0, 0, 0), new Box(48, 48));
    const movement = player.addComponent(new Movement(player.pos, 10, 1));
    const control = player.addComponent(new InputControl(player, input));
    player.build();
    return new ControlledPlayer(input, player, movement, control);
}

describe('InputControl', () => {
    test('steers movement from input and faces the aim direction', () => {
        const subject = controlledPlayer();
        subject.input.movementCoordinates.set(1, 0);
        subject.input.directionCoordinates.set(0, 5);
        subject.control.update(1);
        expect(subject.movement.direction.x).equal(1);
        expect(subject.movement.direction.y).equal(0);
        expect(subject.player.pos.direction).closeTo(Math.PI / 2, CLOSE);
    });

    test('keeps facing the same way when there is no aim input', () => {
        const subject = controlledPlayer();
        subject.player.pos.direction = 1.2;
        subject.control.update(1);
        expect(subject.player.pos.direction).equal(1.2);
    });

    test('fires a held weapon while the fire action is held', () => {
        const subject = controlledPlayer();
        const player = subject.player;
        const gun = new RecordingGun(new Point(0, 0, 0), new Pool<Entity>(new CountingBulletFactory()));
        gun.placementOffset.set(0, 0);
        player.addComponent(new WeaponHolder(player.pos, gun));
        player.build();
        subject.control.update(1);
        subject.input.press(InputAction.ACTION_1);
        subject.control.update(1);
        expect(gun.attacks).equal(1);
    });

    test('can be handed to another entity', () => {
        const subject = controlledPlayer();
        const other = new Entity(EntityKind.NONE, new Point(0, 0, 0), new Box(1, 1));
        const otherMovement = other.addComponent(new Movement(other.pos));
        other.build();
        subject.control.setEntity(other);
        subject.input.movementCoordinates.set(0, 1);
        subject.control.update(1);
        expect(otherMovement.direction.x).equal(0);
        expect(otherMovement.direction.y).equal(1);
    });
});

describe('Pointer', () => {
    test('sits at the aim point and only shows once aiming away from the player', () => {
        const camera = new Camera(600, 300);
        camera.setTarget(new Vector(100, 100));
        const input = new InputState();
        const pointer = spawnPointer(input, camera);
        const pointerControl = pointer.components.pointer!;

        input.directionCoordinates.set(3, 0);
        pointerControl.update(1);
        expect(pointerControl.isShown).equal(false);

        input.directionCoordinates.set(50, -20);
        pointerControl.update(1);
        expect(pointer.pos.x).equal(150);
        expect(pointer.pos.y).equal(80);
        expect(pointerControl.isShown).equal(true);
    });

    test('is not part of the lit world, so the GPU never draws it', () => {
        const pointer = spawnPointer(new InputState(), new Camera(600, 300));
        expect(pointer.components.material).isNull();
    });
});

describe('giveGun', () => {
    test('arms an entity with a gun that fires bullets from the pool', () => {
        createdBullets = [];
        const pool = new Pool<Entity>(new CountingBulletFactory());
        const player = new Entity(EntityKind.PLAYER, new Point(0, 0, 0), new Box(48, 48));
        giveGun(player, spawnGun(pool).components.gun!);
        player.components.weaponHolder!.attack();
        expect(createdBullets.length).equal(1);
    });
});
