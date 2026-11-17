import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Collision, CollisionLayer, CollisionListener, CollisionShape } from './Collision';
import { Damage } from './Damage';
import { Health, HealthListener } from './Health';
import { Movement } from './Movement';
import { DamageCollisionBehaviour } from '../behaviours/DamageCollisionBehaviour';
import { Box } from '../../lib/geometry/Box';
import { Circle } from '../../lib/geometry/Circle';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';

const CLOSE: f64 = 0.005;

class DeathCounter extends HealthListener {
    deaths: i32 = 0;

    onDeath(health: Health): void {
        this.deaths++;
    }
}

class CollisionCounter extends CollisionListener {
    collided: i32 = 0;

    onCollide(collision: Collision): void {
        this.collided++;
    }
}

function box(): Box {
    return new Box(10, 10, new Vector(0, 0));
}

describe('Health', () => {
    test('dies once when it drops to zero, and can be revived with set', () => {
        const health = new Health(10);
        const counter = new DeathCounter();
        health.on(counter);
        health.take(4);
        expect(health.value).equal(6);
        health.take(10);
        health.take(10);
        expect(counter.deaths).equal(1);
        health.set(100);
        expect(health.value).equal(100);
        expect(health.isDead).equal(false);
        health.take(100);
        expect(counter.deaths).equal(2);
    });

    test('stops notifying a listener removed with off', () => {
        const health = new Health(1);
        const counter = new DeathCounter();
        health.on(counter);
        health.off(counter);
        health.take(5);
        expect(counter.deaths).equal(0);
    });
});

describe('Movement', () => {
    test('moves along its direction at its speed regardless of direction length', () => {
        const pos = new Point(0, 0, 0);
        const movement = new Movement(pos, 10, 1);
        movement.direction.set(0, 50);
        movement.update(0.5);
        expect(pos.x).closeTo(0, CLOSE);
        expect(pos.y).closeTo(5, CLOSE);
    });

    test('keeps moving along its facing when it has no friction', () => {
        const pos = new Point(0, 0, Math.PI / 2);
        const movement = new Movement(pos, 20, 0);
        movement.update(1);
        expect(pos.y).closeTo(20, CLOSE);
    });

    test('remembers where each step started, so fast movers can be traced along their path', () => {
        const pos = new Point(5, 5, 0);
        const movement = new Movement(pos, 20, 0);
        movement.update(1);
        expect(movement.stepStart.x).equal(5);
        expect(movement.stepStart.y).equal(5);
        pos.set(100, 100);
        movement.clearPath();
        expect(movement.stepStart.x).equal(100);
        expect(movement.stepStart.y).equal(100);
    });

    test('stops steering when reset', () => {
        const movement = new Movement(new Point(0, 0, 0), 10, 1);
        movement.direction.set(1, 1);
        movement.reset();
        expect(movement.direction.x).equal(0);
        expect(movement.direction.y).equal(0);
    });
});

describe('Damage', () => {
    test('is ready again once its cooldown has elapsed', () => {
        const damage = new Damage(6, 1);
        expect(damage.isReady).equal(true);
        damage.dealt();
        expect(damage.isReady).equal(false);
        damage.update(0.6);
        expect(damage.isReady).equal(false);
        damage.update(0.6);
        expect(damage.isReady).equal(true);
    });
});

describe('DamageCollisionBehaviour', () => {
    test('lets the attacker hurt the defender no faster than its cooldown', () => {
        const health = new Health(100);
        const damage = new Damage(6, 1);
        const attacker = new DamageCollisionBehaviour().inflictDamage(damage);
        const defender = new DamageCollisionBehaviour().acceptDamage(health);
        attacker.action(defender);
        attacker.action(defender);
        expect(health.value).equal(94);
        damage.update(1);
        attacker.action(defender);
        expect(health.value).equal(88);
    });
});

describe('Collision', () => {
    test('only pairs with layers both sides are interested in', () => {
        const player = Collision.ofBox(box(), CollisionLayer.PLAYER, CollisionLayer.ENEMY);
        const zombie = Collision.ofBox(box(), CollisionLayer.ENEMY, CollisionLayer.PLAYER | CollisionLayer.ENEMY | CollisionLayer.PROJECTILE);
        const bullet = Collision.ofBox(box(), CollisionLayer.PROJECTILE, CollisionLayer.ENEMY);
        expect(player.canCollideWith(zombie)).equal(true);
        expect(bullet.canCollideWith(zombie)).equal(true);
        expect(bullet.canCollideWith(player)).equal(false);
        expect(bullet.canCollideWith(bullet)).equal(false);
        expect(Collision.ofBox(box()).canCollideWith(Collision.ofBox(box()))).equal(true);
    });

    test('runs matching behaviours in whichever direction is dominant', () => {
        const health = new Health(100);
        const zombie = Collision.ofBox(new Box(10, 10));
        const player = Collision.ofBox(new Box(10, 10));
        zombie.behaviours.zombieDamage = new DamageCollisionBehaviour().inflictDamage(new Damage(5));
        player.behaviours.zombieDamage = new DamageCollisionBehaviour().acceptDamage(health);
        player.testBehaviours(zombie);
        expect(health.value).equal(95);
    });

    test('pushes a box away from a circle in the opposite direction to the circle', () => {
        const circle = Collision.ofCircle(new Circle(20, new Vector(0, 0)));
        const box = Collision.ofBox(new Box(20, 20, new Vector(25, 0)));
        const circlePush = new Vector(0, 0), boxPush = new Vector(0, 0);
        expect(circle.separationFrom(box, circlePush)).equal(true);
        expect(box.separationFrom(circle, boxPush)).equal(true);
        expect(circlePush.x).closeTo(-5, CLOSE);
        expect(boxPush.x).closeTo(5, CLOSE);
        expect(circle.shape).equal(CollisionShape.CIRCLE);
        expect(circle.halfWidth).equal(20);
        expect(box.halfWidth).equal(10);
    });

    test('treats a point as having no size, so a swept path never hits it', () => {
        const point = Collision.ofPoint(new Point(0, 0, 0), CollisionLayer.PROJECTILE, CollisionLayer.ENEMY);
        expect(point.shape).equal(CollisionShape.POINT);
        expect(point.radius).equal(0);
        expect(point.entryAlong(new Vector(-10, 0), new Vector(10, 0))).equal(Infinity);
        expect(point.separationFrom(Collision.ofCircle(new Circle(20, new Vector(0, 0))), new Vector(0, 0))).equal(false);
    });

    test('announces collisions', () => {
        const collision = Collision.ofBox(new Box(1, 1));
        const counter = new CollisionCounter();
        collision.on(counter);
        collision.setAsCollided();
        expect(counter.collided).equal(1);
    });
});
