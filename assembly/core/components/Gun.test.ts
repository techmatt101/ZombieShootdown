import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Gun, WeaponListener } from './Gun';
import { Movement } from './Movement';
import { WeaponHolder } from './WeaponHolder';
import { Entity, EntityKind } from '../Entity';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { Pool, PoolFactory } from '../../lib/Pool';

const CLOSE: f64 = 0.005;
const BULLET_SPEED: f64 = 80;
const COOLDOWN: f64 = 1.5;

let bullets: Entity[] = [];

class RecordingBulletFactory extends PoolFactory<Entity> {
    create(): Entity {
        const bullet = new Entity(EntityKind.BULLET, new Point(0, 0, 0), new Box(8, 5));
        bullet.addComponent(new Movement(bullet.pos, BULLET_SPEED));
        bullet.build();
        bullets.push(bullet);
        return bullet;
    }
}

class ShotCounter extends WeaponListener {
    shots: i32 = 0;

    onFired(gun: Gun): void {
        this.shots++;
    }
}

class ArmedPlayer {
    constructor(public gun: Gun, public holder: WeaponHolder) {}
}

function armedPlayer(): ArmedPlayer {
    bullets = [];
    const pool = new Pool<Entity>(new RecordingBulletFactory());
    const gunEntity = new Entity(EntityKind.GUN, new Point(0, 0, 0), new Box(14, 5));
    const gun = gunEntity.addComponent(new Gun(gunEntity.pos, pool));
    gunEntity.build();
    const player = new Entity(EntityKind.PLAYER, new Point(100, 100, Math.PI / 2), new Box(48, 48));
    const holder = player.addComponent(new WeaponHolder(player.pos, gun));
    player.build();
    return new ArmedPlayer(gun, holder);
}

describe('Gun', () => {
    test('is held in front of its holder, facing the same way', () => {
        const armed = armedPlayer();
        const gun = armed.gun;
        armed.holder.update(1);
        expect(gun.pos.x).closeTo(100, CLOSE);
        expect(gun.pos.y).closeTo(132, CLOSE);
        expect(gun.pos.direction).closeTo(Math.PI / 2, CLOSE);
    });

    test('fires a bullet from the gun, then waits out its cooldown', () => {
        const armed = armedPlayer();
        const gun = armed.gun, holder = armed.holder;
        holder.update(1);
        holder.attack();
        holder.attack();
        expect(bullets.length).equal(1);
        const bulletPos = bullets[0].pos;
        expect(bulletPos.x).equal(gun.pos.x);
        expect(bulletPos.y).equal(gun.pos.y);
        expect(bulletPos.direction).equal(gun.pos.direction);
        gun.update(COOLDOWN);
        holder.attack();
        expect(bullets.length).equal(2);
    });

    test('announces each shot it actually fires', () => {
        const armed = armedPlayer();
        const gun = armed.gun, holder = armed.holder;
        const counter = new ShotCounter();
        gun.on(counter);
        holder.attack();
        holder.attack();
        expect(counter.shots).equal(1);
        gun.update(COOLDOWN);
        holder.attack();
        expect(counter.shots).equal(2);
    });

    test('starts a reused bullet\'s path at the gun, not where it last died', () => {
        const armed = armedPlayer();
        const gun = armed.gun, holder = armed.holder;
        holder.attack();
        const bullet = bullets[0];
        bullet.pos.set(5000, 5000);
        bullet.components.movement!.update(1);
        bullet.active = false;
        bullet.available = true;
        gun.update(COOLDOWN);
        holder.attack();
        expect(bullets.length).equal(1);
        expect(bullet.components.movement!.stepStart.x).equal(gun.pos.x);
        expect(bullet.components.movement!.stepStart.y).equal(gun.pos.y);
    });
});
