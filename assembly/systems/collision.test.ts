import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { TILE_SIZE } from '../world/constants';
import { KIND_ZOMBIE, alive, createEntity, facing, flushRemovals, posX, posY } from '../entities/store';
import {
    LAYER_ENEMY, LAYER_PLAYER, LAYER_PROP, SHAPE_BOX, SHAPE_CIRCLE, addCollision, addMovement, health, moveX, moveY, touching,
} from '../entities/components';
import { spawnBullet, spawnZombie } from '../entities/factories';
import { collide, pairsTested, setWorldCollisions } from './collision';
import { moveEntity } from './movement';
import { freshLevel, openRoom, tileCentre } from '../testing/level';
import { game } from '../game/state';

function circle(x: f64, y: f64, radius: f64, moves: bool, bodyLayer: u8 = LAYER_ENEMY, mask: u8 = LAYER_ENEMY): i32 {
    const id = createEntity(KIND_ZOMBIE, x, y, radius * 2, radius * 2);
    if (moves) addMovement(id, 0, 1);
    addCollision(id, SHAPE_CIRCLE, radius, bodyLayer, mask);
    return id;
}

function bulletAt(x: f64, y: f64, direction: f64): i32 {
    return spawnBullet(x, y, direction);
}

describe('collision', () => {
    test('splits the push between two moving bodies', () => {
        freshLevel(openRoom(20));
        const a = circle(200, 200, 20, true), b = circle(230, 200, 20, true);
        collide();
        expect(posX[a]).closeTo(195, 1e-9);
        expect(posX[b]).closeTo(235, 1e-9);
        expect(touching[a]).equal(true);
        expect(touching[b]).equal(true);
    });

    test('pushes only the moving body away from a static one', () => {
        freshLevel(openRoom(20));
        const still = circle(200, 200, 20, false), mover = circle(230, 200, 20, true);
        collide();
        expect(posX[still]).equal(200);
        expect(posX[mover]).closeTo(240, 1e-9);
    });

    test('ignores pairs whose layers do not interact', () => {
        freshLevel(openRoom(20));
        const a = circle(200, 200, 20, true, LAYER_PLAYER, LAYER_PROP);
        const b = circle(230, 200, 20, true, LAYER_ENEMY, LAYER_PLAYER);
        collide();
        expect(posX[a]).equal(200);
        expect(posX[b]).equal(230);
        expect(pairsTested()).equal(0);
    });

    test('pushes overlapping circles apart along the line between them, so crowds spread', () => {
        freshLevel(openRoom(20));
        const a = circle(200, 200, 20, true), b = circle(210, 210, 20, true);
        collide();
        const distance = Math.hypot(posX[b] - posX[a], posY[b] - posY[a]);
        expect(distance).closeTo(40, 1e-9);
        expect(posX[b] - posX[a]).closeTo(posY[b] - posY[a], 1e-9);
    });

    test('pushes moving bodies out of solid tiles and reports the hit', () => {
        freshLevel(openRoom(10));
        const id = circle(TILE_SIZE + 10, 200, 20, true);
        collide();
        expect(posX[id]).closeTo(TILE_SIZE + 20, 1e-9);
        expect(touching[id]).equal(true);
    });

    test('slides smoothly along a flat wall, without catching on the seams between tiles', () => {
        freshLevel(openRoom(20));
        const id = circle(200, TILE_SIZE + 21, 21, true);
        addMovement(id, 10, 1);
        moveX[id] = 1;
        moveY[id] = -0.3;
        for (let i = 0; i < 20; i++) {
            moveEntity(id, 1);
            collide();
        }
        expect(posY[id]).closeTo(TILE_SIZE + 21, 1e-6);
        expect(posX[id]).greaterThan(380);
    });

    test('hits a zombie it would have skipped straight past in one big step', () => {
        freshLevel(openRoom(30));
        game.mode = 1;
        const zombie = spawnZombie(400, 300, game.random);
        const bullet = bulletAt(300, 300, 0);
        moveEntity(bullet, 3);
        collide();
        expect(health[zombie]).equal(70);
        expect(posX[bullet]).closeTo(379, 1e-9);
        flushRemovals();
        expect(alive[bullet]).equal(false);
    });

    test('hits only the nearest of two zombies in its path, whatever order they were added in', () => {
        freshLevel(openRoom(30));
        const far = spawnZombie(500, 300, game.random);
        const near = spawnZombie(420, 300, game.random);
        const bullet = bulletAt(300, 300, 0);
        moveEntity(bullet, 4);
        collide();
        expect(health[near]).equal(70);
        expect(health[far]).equal(100);
    });

    test('cannot skip through a wall one tile thick, stopping at its surface', () => {
        freshLevel([
            '##########',
            '#....#...#',
            '#....#...#',
            '##########',
        ]);
        const zombie = spawnZombie(tileCentre(7), tileCentre(1), game.random);
        const bullet = bulletAt(tileCentre(2), tileCentre(1), 0);
        moveEntity(bullet, 3);
        collide();
        expect(posX[bullet]).closeTo(5 * TILE_SIZE, 1e-9);
        expect(health[zombie]).equal(100);
    });

    test('flies on untouched through open space, and never shoves the bodies it misses', () => {
        freshLevel(openRoom(30));
        const zombie = spawnZombie(400, 380, game.random);
        const bullet = bulletAt(300, 300, 0);
        moveEntity(bullet, 2);
        collide();
        expect(alive[bullet]).equal(true);
        expect(posX[zombie]).equal(400);
        expect(posY[zombie]).equal(380);
    });

    test('pushes a box away from a circle in the opposite direction to the circle', () => {
        freshLevel(openRoom(20));
        const box = createEntity(KIND_ZOMBIE, 200, 200, 40, 40);
        addMovement(box, 0, 1);
        addCollision(box, SHAPE_BOX, 0, LAYER_ENEMY, LAYER_ENEMY);
        const round = circle(235, 200, 20, true);
        collide();
        expect(posX[box]).lessThan(200);
        expect(posX[round]).greaterThan(235);
    });

    test('uses up a bullet on the first thing it hits, so it hits nothing else', () => {
        freshLevel(openRoom(30));
        const zombie = spawnZombie(400, 300, game.random);
        const bullet = bulletAt(300, 300, 0);
        facing[bullet] = 0;
        moveEntity(bullet, 3);
        collide();
        collide();
        expect(health[zombie]).equal(70);
    });
});

describe('collision without a world', () => {
    test('lets bodies jostle freely when there are no tiles to bump into, as in the bunny benchmark', () => {
        freshLevel([]);
        setWorldCollisions(false);
        const a = circle(0, 0, 20, true), b = circle(10, 0, 20, true);
        collide();
        setWorldCollisions(true);
        expect(posX[a]).closeTo(-15, 1e-9);
        expect(posX[b]).closeTo(25, 1e-9);
    });
});
