import { describe, expect, it } from 'vitest';
import type { Entity } from 'apparatus/sim/core/Entity';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { Box } from 'apparatus/sim/geometry/Box';
import { Point } from 'apparatus/sim/geometry/Point';
import { Pool, PoolFactory } from 'apparatus/sim/util/Pool';
import { Listener } from 'apparatus/sim/util/Signal';
import { giveGun, spawnGun } from '../entities/weapons';
import { ZsKind, zsEntity } from '../entities/zsEntity';
import { slotsOf } from '../ZsSlots';
import type { Gun } from './Gun';
import type { WeaponHolder } from './WeaponHolder';

const CLOSE_DIGITS = 2;
const BULLET_SPEED = 80;
const COOLDOWN = 1.5;

let bullets : Entity[] = [];

class RecordingBulletFactory extends PoolFactory<Entity> {
    create() : Entity {
        const bullet = zsEntity(ZsKind.BULLET, new Point(0, 0, 0), new Box(8, 5));
        bullet.addComponent(new Movement(bullet.pos, BULLET_SPEED));
        bullet.build();
        bullets.push(bullet);
        return bullet;
    }
}

class ShotCounter extends Listener<Gun> {
    shots = 0;

    hear(gun : Gun) : void {
        this.shots++;
    }
}

interface ArmedPlayer {
    gun : Gun;
    holder : WeaponHolder;
}

function armedPlayer() : ArmedPlayer {
    bullets = [];
    const gun = slotsOf(spawnGun(new Pool<Entity>(new RecordingBulletFactory()))).gun!;
    const player = zsEntity(ZsKind.PLAYER, new Point(100, 100, Math.PI / 2), new Box(48, 48));
    giveGun(player, gun);
    return { gun, holder: slotsOf(player).weaponHolder! };
}

describe('Gun', () => {
    it('is held in front of its holder, facing the same way', () => {
        const armed = armedPlayer();
        const gun = armed.gun;
        armed.holder.update(1);
        expect(gun.pos.x).toBeCloseTo(100, CLOSE_DIGITS);
        expect(gun.pos.y).toBeCloseTo(132, CLOSE_DIGITS);
        expect(gun.pos.direction).toBeCloseTo(Math.PI / 2, CLOSE_DIGITS);
    });

    it('fires a bullet from the gun, then waits out its cooldown', () => {
        const armed = armedPlayer();
        const gun = armed.gun, holder = armed.holder;
        holder.update(1);
        holder.attack();
        holder.attack();
        expect(bullets.length).toBe(1);
        const bulletPos = bullets[0].pos;
        expect(bulletPos.x).toBe(gun.pos.x);
        expect(bulletPos.y).toBe(gun.pos.y);
        expect(bulletPos.direction).toBe(gun.pos.direction);
        gun.update(COOLDOWN);
        holder.attack();
        expect(bullets.length).toBe(2);
    });

    it('announces each shot it actually fires', () => {
        const armed = armedPlayer();
        const gun = armed.gun, holder = armed.holder;
        const counter = new ShotCounter();
        gun.fired.on(counter);
        holder.attack();
        holder.attack();
        expect(counter.shots).toBe(1);
        gun.update(COOLDOWN);
        holder.attack();
        expect(counter.shots).toBe(2);
    });

    it('starts a reused bullet\'s path at the gun, not where it last died', () => {
        const armed = armedPlayer();
        const gun = armed.gun, holder = armed.holder;
        holder.attack();
        const bullet = bullets[0];
        bullet.pos.set(5000, 5000);
        bullet.components.movement!.update(1);
        bullet.release();
        gun.update(COOLDOWN);
        holder.attack();
        expect(bullets.length).toBe(1);
        expect(bullet.components.movement!.stepStart.x).toBe(gun.pos.x);
        expect(bullet.components.movement!.stepStart.y).toBe(gun.pos.y);
    });
});
