import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { CollisionSystem } from './CollisionSystem';
import { DamageCollisionBehaviour } from '../behaviours/DamageCollisionBehaviour';
import { COLLIDES_WITH_EVERYTHING, Collision, CollisionLayer, CollisionListener } from '../components/Collision';
import { Damage } from '../components/Damage';
import { Health } from '../components/Health';
import { Movement } from '../components/Movement';
import { Entity, EntityKind } from '../Entity';
import { Box } from '../../lib/geometry/Box';
import { Circle } from '../../lib/geometry/Circle';
import { Point } from '../../lib/geometry/Point';
import { chunksFromRows } from '../../testing/worldFixtures';
import { TILE_SIZE } from '../../world/constants';
import { TileMap } from '../../world/TileMap';

const BODY_RADIUS: f64 = 21;
const BOX_SHAPED: f64 = 0;
const CLOSE: f64 = 0.005;

class DeactivateOnHit extends CollisionListener {
    constructor(private entity: Entity) {
        super();
    }

    onCollide(collision: Collision): void {
        this.entity.active = false;
    }
}

let hits: i32 = 0;

class CountHits extends CollisionListener {
    onCollide(collision: Collision): void {
        hits++;
    }
}

class Target {
    constructor(public entity: Entity, public health: Health) {}
}

function body(x: f64, y: f64, moves: bool = true, layer: i32 = CollisionLayer.DEFAULT, mask: i32 = COLLIDES_WITH_EVERYTHING, radius: f64 = BOX_SHAPED): Entity {
    const entity = new Entity(EntityKind.NONE, new Point(x, y, 0), new Box(48, 48));
    if (moves) {
        entity.addComponent(new Movement(entity.pos));
    }
    const collision = radius === BOX_SHAPED
        ? Collision.ofBox(entity.geometry, layer, mask)
        : Collision.ofCircle(new Circle(radius, entity.pos), layer, mask);
    entity.addComponent(collision);
    entity.build();
    return entity;
}

function zombie(x: f64, y: f64): Target {
    const entity = body(x, y, false, CollisionLayer.ENEMY, COLLIDES_WITH_EVERYTHING, BODY_RADIUS);
    const health = entity.addComponent(new Health(100));
    entity.components.collision!.behaviours.playerDamage = new DamageCollisionBehaviour().acceptDamage(health);
    return new Target(entity, health);
}

function bulletFrom(fromX: f64, fromY: f64, toX: f64, toY: f64): Entity {
    const bullet = new Entity(EntityKind.BULLET, new Point(fromX, fromY, 0), new Box(8, 5));
    const movement = bullet.addComponent(new Movement(bullet.pos));
    const collision = bullet.addComponent(Collision.ofPoint(bullet.pos, CollisionLayer.PROJECTILE, CollisionLayer.ENEMY));
    collision.behaviours.playerDamage = new DamageCollisionBehaviour().inflictDamage(bullet.addComponent(new Damage(30)));
    bullet.build();
    collision.on(new DeactivateOnHit(bullet));
    movement.clearPath();
    bullet.pos.set(toX, toY);
    return bullet;
}

describe('CollisionSystem', () => {
    test('splits the push between two moving bodies', () => {
        const system = new CollisionSystem();
        const left = body(0, 0), right = body(40, 0);
        system.add(left);
        system.add(right);
        system.update(1);
        expect(left.pos.x).closeTo(-4, CLOSE);
        expect(right.pos.x).closeTo(44, CLOSE);
    });

    test('pushes only the moving body away from a static one', () => {
        const system = new CollisionSystem();
        const mover = body(0, 0), wall = body(40, 0, false);
        system.add(mover);
        system.add(wall);
        system.update(1);
        expect(mover.pos.x).closeTo(-8, CLOSE);
        expect(wall.pos.x).equal(40);
    });

    test('ignores pairs whose layers do not interact', () => {
        const system = new CollisionSystem();
        const bullet = body(0, 0, true, CollisionLayer.PROJECTILE, CollisionLayer.ENEMY);
        const player = body(10, 0, true, CollisionLayer.PLAYER, CollisionLayer.ENEMY);
        system.add(bullet);
        system.add(player);
        system.update(1);
        expect(bullet.pos.x).equal(0);
        expect(player.pos.x).equal(10);
        expect(system.pairsTested).equal(0);
    });

    test('stops a body that was used up earlier in the pass from hitting anything else', () => {
        const system = new CollisionSystem();
        const bullet = body(0, 0, true, CollisionLayer.PROJECTILE, CollisionLayer.ENEMY);
        const bulletCollision = bullet.components.collision!;
        bulletCollision.behaviours.playerDamage = new DamageCollisionBehaviour().inflictDamage(bullet.addComponent(new Damage(30)));
        bulletCollision.on(new DeactivateOnHit(bullet));

        const zombieHealth: Health[] = [];
        for (let i = 0; i < 2; i++) {
            const zombie = body(<f64>(4 * i), 0, false, CollisionLayer.ENEMY);
            const health = zombie.addComponent(new Health(100));
            zombie.components.collision!.behaviours.playerDamage = new DamageCollisionBehaviour().acceptDamage(health);
            zombieHealth.push(health);
            system.add(zombie);
        }
        system.add(bullet);
        system.update(1);
        expect(zombieHealth[0].value + zombieHealth[1].value).equal(170);
    });

    test('pushes moving bodies out of solid tiles and reports the hit', () => {
        const tileMap = new TileMap(chunksFromRows(['....#', '....#', '....#']));
        const system = new CollisionSystem(tileMap);
        const mover = body(4 * TILE_SIZE - 10, TILE_SIZE * 1.5);
        hits = 0;
        mover.components.collision!.on(new CountHits());
        system.add(mover);
        system.update(1);
        expect(mover.pos.x).closeTo(4 * TILE_SIZE - 24, CLOSE);
        expect(hits).greaterThan(0);
    });
});

describe('CollisionSystem with round bodies', () => {
    test('pushes overlapping circles apart along the line between them, so crowds spread', () => {
        const system = new CollisionSystem();
        const a = body(0, 0, true, CollisionLayer.DEFAULT, COLLIDES_WITH_EVERYTHING, BODY_RADIUS);
        const b = body(20, 20, true, CollisionLayer.DEFAULT, COLLIDES_WITH_EVERYTHING, BODY_RADIUS);
        system.add(a);
        system.add(b);
        system.update(1);
        expect(Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y)).closeTo(BODY_RADIUS * 2, CLOSE);
        expect(b.pos.x - a.pos.x).closeTo(b.pos.y - a.pos.y, CLOSE);
    });

    test('slides a body diagonally off a wall corner instead of stopping it dead', () => {
        const tileMap = new TileMap(chunksFromRows(['....', '.#..', '....']));
        const system = new CollisionSystem(tileMap);
        const cornerX = 2 * TILE_SIZE, cornerY = 2 * TILE_SIZE;
        const mover = body(cornerX + 10, cornerY + 10, true, CollisionLayer.DEFAULT, COLLIDES_WITH_EVERYTHING, BODY_RADIUS);
        system.add(mover);
        system.update(1);
        expect(Math.hypot(mover.pos.x - cornerX, mover.pos.y - cornerY)).closeTo(BODY_RADIUS, CLOSE);
        expect(mover.pos.x - cornerX).closeTo(mover.pos.y - cornerY, CLOSE);
    });

    test('slides smoothly along a flat wall, without catching on the seams between tiles', () => {
        const tileMap = new TileMap(chunksFromRows(['....', '....', '####']));
        const system = new CollisionSystem(tileMap);
        const seamX = 2 * TILE_SIZE;
        const mover = body(seamX, 2 * TILE_SIZE - 15, true, CollisionLayer.DEFAULT, COLLIDES_WITH_EVERYTHING, BODY_RADIUS);
        system.add(mover);
        system.update(1);
        expect(mover.pos.x).closeTo(seamX, CLOSE);
        expect(mover.pos.y).closeTo(2 * TILE_SIZE - BODY_RADIUS, CLOSE);
    });
});

describe('CollisionSystem projectiles', () => {
    test('hits a zombie it would have skipped straight past in one big step', () => {
        const system = new CollisionSystem();
        const target = zombie(100, 0);
        const bullet = bulletFrom(0, 0, 400, 0);
        system.add(target.entity);
        system.add(bullet);
        system.update(1);
        expect(target.health.value).equal(70);
        expect(bullet.active).equal(false);
        expect(bullet.pos.x).closeTo(100 - BODY_RADIUS, CLOSE);
    });

    test('hits only the nearest of two zombies in its path, whatever order they were added in', () => {
        const system = new CollisionSystem();
        const far = zombie(300, 0), near = zombie(150, 0);
        system.add(far.entity);
        system.add(near.entity);
        system.add(bulletFrom(0, 0, 400, 0));
        system.update(1);
        expect(near.health.value).equal(70);
        expect(far.health.value).equal(100);
    });

    test('cannot skip through a wall one tile thick, stopping at its surface', () => {
        const tileMap = new TileMap(chunksFromRows(['..#....']));
        const system = new CollisionSystem(tileMap);
        const behindWall = zombie(5 * TILE_SIZE, TILE_SIZE / 2);
        const bullet = bulletFrom(TILE_SIZE / 2, TILE_SIZE / 2, 6 * TILE_SIZE, TILE_SIZE / 2);
        system.add(behindWall.entity);
        system.add(bullet);
        system.update(1);
        expect(bullet.active).equal(false);
        expect(bullet.pos.x).closeTo(2 * TILE_SIZE, CLOSE);
        expect(behindWall.health.value).equal(100);
    });

    test('flies on untouched through open space, and never shoves the bodies it misses', () => {
        const tileMap = new TileMap(chunksFromRows(['.......']));
        const system = new CollisionSystem(tileMap);
        const bystander = zombie(100, 60);
        const bullet = bulletFrom(0, TILE_SIZE / 2, 200, TILE_SIZE / 2);
        system.add(bystander.entity);
        system.add(bullet);
        system.update(1);
        expect(bullet.active).equal(true);
        expect(bullet.pos.x).equal(200);
        expect(bystander.entity.pos.y).equal(60);
    });
});
