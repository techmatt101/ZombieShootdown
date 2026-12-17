import { describe, expect, it } from 'vitest';
import { Collision, CollisionLayer, CollisionShape } from 'apparatus/sim/core/components/Collision';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { Box } from 'apparatus/sim/geometry/Box';
import { Circle } from 'apparatus/sim/geometry/Circle';
import { Point } from 'apparatus/sim/geometry/Point';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { Listener, Listener0 } from 'apparatus/sim/util/Signal';
import { Damage } from 'apparatus/combat/sim/Damage';
import { DamageCollisionBehaviour } from 'apparatus/combat/sim/DamageCollisionBehaviour';
import { Health } from 'apparatus/combat/sim/Health';
import { ZsHurt, ZsKind, zsEntity } from '../entities/zsEntity';
import { slotsOf } from '../ZsSlots';

const CLOSE_DIGITS = 2;

class DeathCounter extends Listener<Health> {
    deaths = 0;

    hear(health : Health) : void {
        this.deaths++;
    }
}

class CollisionCounter extends Listener0 {
    collided = 0;

    hear() : void {
        this.collided++;
    }
}

function box() : Box {
    return new Box(10, 10, new Vector(0, 0));
}

function healthOn(value : number) : Health {
    const entity = zsEntity(ZsKind.ZOMBIE, new Point(0, 0, 0), new Box(1, 1));
    entity.addComponent(new Health(value));
    entity.build();
    return slotsOf(entity).health!;
}

describe('Health', () => {
    it('dies once when it drops to zero, and can be revived with set', () => {
        const health = healthOn(10);
        const counter = new DeathCounter();
        health.died.on(counter);
        health.take(4);
        expect(health.value).toBe(6);
        health.take(10);
        health.take(10);
        expect(counter.deaths).toBe(1);
        health.set(100);
        expect(health.value).toBe(100);
        expect(health.isDead).toBe(false);
        health.take(100);
        expect(counter.deaths).toBe(2);
    });

    it('stops notifying a listener removed with off', () => {
        const health = healthOn(1);
        const counter = new DeathCounter();
        health.died.on(counter);
        health.died.off(counter);
        health.take(5);
        expect(counter.deaths).toBe(0);
    });
});

describe('Movement', () => {
    it('moves along its direction at its speed regardless of direction length', () => {
        const pos = new Point(0, 0, 0);
        const movement = new Movement(pos, 10, 1);
        movement.normalises = true;
        movement.direction.set(0, 50);
        movement.update(0.5);
        expect(pos.x).toBeCloseTo(0, CLOSE_DIGITS);
        expect(pos.y).toBeCloseTo(5, CLOSE_DIGITS);
    });

    it('keeps moving along its facing when it has no friction', () => {
        const pos = new Point(0, 0, Math.PI / 2);
        const movement = new Movement(pos, 20, 0);
        movement.normalises = true;
        movement.update(1);
        expect(pos.y).toBeCloseTo(20, CLOSE_DIGITS);
    });

    it('remembers where each step started, so fast movers can be traced along their path', () => {
        const pos = new Point(5, 5, 0);
        const movement = new Movement(pos, 20, 0);
        movement.normalises = true;
        movement.update(1);
        expect(movement.stepStart.x).toBe(5);
        expect(movement.stepStart.y).toBe(5);
        pos.set(100, 100);
        movement.clearPath();
        expect(movement.stepStart.x).toBe(100);
        expect(movement.stepStart.y).toBe(100);
    });

    it('stops steering when reset', () => {
        const movement = new Movement(new Point(0, 0, 0), 10, 1);
        movement.direction.set(1, 1);
        movement.reset();
        expect(movement.direction.x).toBe(0);
        expect(movement.direction.y).toBe(0);
    });
});

describe('Damage', () => {
    it('is ready again once its cooldown has elapsed', () => {
        const damage = new Damage(6, 1);
        expect(damage.isReady).toBe(true);
        damage.dealt();
        expect(damage.isReady).toBe(false);
        damage.update(0.6);
        expect(damage.isReady).toBe(false);
        damage.update(0.6);
        expect(damage.isReady).toBe(true);
    });
});

describe('DamageCollisionBehaviour', () => {
    it('lets the attacker hurt the defender no faster than its cooldown', () => {
        const health = new Health(100);
        const damage = new Damage(6, 1);
        const attacker = new DamageCollisionBehaviour().inflictDamage(damage);
        const defender = new DamageCollisionBehaviour().acceptDamage(health);
        attacker.action(defender);
        attacker.action(defender);
        expect(health.value).toBe(94);
        damage.update(1);
        attacker.action(defender);
        expect(health.value).toBe(88);
    });
});

describe('Collision', () => {
    it('only pairs with layers both sides are interested in', () => {
        const player = Collision.box(box(), CollisionLayer.PLAYER, CollisionLayer.ENEMY);
        const zombie = Collision.box(box(), CollisionLayer.ENEMY, CollisionLayer.PLAYER | CollisionLayer.ENEMY | CollisionLayer.PROJECTILE);
        const bullet = Collision.box(box(), CollisionLayer.PROJECTILE, CollisionLayer.ENEMY);
        expect(player.canCollideWith(zombie)).toBe(true);
        expect(bullet.canCollideWith(zombie)).toBe(true);
        expect(bullet.canCollideWith(player)).toBe(false);
        expect(bullet.canCollideWith(bullet)).toBe(false);
        expect(Collision.box(box()).canCollideWith(Collision.box(box()))).toBe(true);
    });

    it('runs matching behaviours in whichever direction is dominant', () => {
        const health = new Health(100);
        const zombie = Collision.box(new Box(10, 10));
        const player = Collision.box(new Box(10, 10));
        zombie.behaviours.set(ZsHurt.ZOMBIE_DAMAGE, new DamageCollisionBehaviour().inflictDamage(new Damage(5)));
        player.behaviours.set(ZsHurt.ZOMBIE_DAMAGE, new DamageCollisionBehaviour().acceptDamage(health));
        zombie.buildBehaviours();
        player.buildBehaviours();
        player.testBehaviours(zombie);
        expect(health.value).toBe(95);
    });

    it('pushes a box away from a circle in the opposite direction to the circle', () => {
        const circle = Collision.circle(new Circle(20, new Vector(0, 0)));
        const pushed = Collision.box(new Box(20, 20, new Vector(25, 0)));
        const circlePush = new Vector(0, 0), boxPush = new Vector(0, 0);
        expect(circle.separationFrom(pushed, circlePush)).toBe(true);
        expect(pushed.separationFrom(circle, boxPush)).toBe(true);
        expect(circlePush.x).toBeCloseTo(-5, CLOSE_DIGITS);
        expect(boxPush.x).toBeCloseTo(5, CLOSE_DIGITS);
        expect(circle.shape).toBe(CollisionShape.CIRCLE);
        expect(circle.halfWidth).toBe(20);
        expect(pushed.halfWidth).toBe(10);
    });

    it('treats a point as having no size, so a swept path never hits it', () => {
        const point = Collision.point(new Point(0, 0, 0), CollisionLayer.PROJECTILE, CollisionLayer.ENEMY);
        expect(point.shape).toBe(CollisionShape.POINT);
        expect(point.radius).toBe(0);
        expect(point.entryAlong(new Vector(-10, 0), new Vector(10, 0))).toBe(Infinity);
        expect(point.separationFrom(Collision.circle(new Circle(20, new Vector(0, 0))), new Vector(0, 0))).toBe(false);
    });

    it('announces collisions', () => {
        const collision = Collision.box(new Box(1, 1));
        const counter = new CollisionCounter();
        collision.collided.on(counter);
        collision.setAsCollided();
        expect(counter.collided).toBe(1);
    });
});
