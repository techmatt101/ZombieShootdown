import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Brain } from './Brain';
import { FIELD_OF_VIEW_HALF_ANGLE, MAX_SEARCH_TIME, WANDER_SPEED, ZombieAI } from './ZombieAI';
import { AI } from '../components/AI';
import { Movement } from '../components/Movement';
import { Entity, EntityKind } from '../Entity';
import { DebugShape, DebugShapes, FLOATS_PER_SHAPE } from '../render/DebugShapes';
import { AISystem } from '../systems/AISystem';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { chunksFromRows, tileCentre } from '../../testing/worldFixtures';
import { TILE_SIZE } from '../../world/constants';
import { TileMap } from '../../world/TileMap';

const CLOSE: f64 = 0.005;
const CHASE_SPEED: f64 = 20;
const SIGHT_DISTANCE: f64 = TILE_SIZE * 10;
const FACING_RIGHT: f64 = 0;
const FACING_LEFT: f64 = Math.PI;
const AI_SEED: u32 = 1;
const OPEN_ROOM: string[] = ['..............', '..............', '..............', '..............', '..............', '..............', '..............'];
const WALLED_ROOM: string[] = ['.......#......', '.......#......', '.......#......', '.......#......', '.......#......', '.......#......', '.......#......'];

class ZombieFixture {
    constructor(public tileMap: TileMap, public player: Entity, public zombie: Entity, public movement: Movement, public ai: ZombieAI) {}
}

function setUp(rows: string[], zombieTileX: f64, zombieTileY: f64, playerTileX: f64, playerTileY: f64, facing: f64 = FACING_RIGHT): ZombieFixture {
    const tileMap = new TileMap(chunksFromRows(rows));
    const player = new Entity(EntityKind.PLAYER, new Point(tileCentre(playerTileX), tileCentre(playerTileY), 0), new Box(48, 48));
    const zombie = new Entity(EntityKind.ZOMBIE, new Point(tileCentre(zombieTileX), tileCentre(zombieTileY), facing), new Box(48, 48));
    const movement = zombie.addComponent(new Movement(zombie.pos, CHASE_SPEED, 1));
    const ai = new ZombieAI(zombie, player, CHASE_SPEED, SIGHT_DISTANCE, AI_SEED);
    zombie.addComponent(new AI(ai));
    zombie.build();
    return new ZombieFixture(tileMap, player, zombie, movement, ai);
}

function countShapes(debug: DebugShapes, shape: DebugShape): i32 {
    let count = 0;
    for (let i = 0; i < debug.count; i++) {
        if (debug.data[i * FLOATS_PER_SHAPE] === <f32>shape) count++;
    }
    return count;
}

let thoughts: i32[] = [];

class RecordingBrain extends Brain {
    constructor(private index: i32) {
        super();
    }

    think(tileMap: TileMap): void {
        thoughts.push(this.index);
    }

    update(dt: f64): void {}

    reset(): void {}
}

describe('ZombieAI', () => {
    test('chases at its own chase speed when the player is in its field of view', () => {
        const fixture = setUp(['......'], 0, 0, 5, 0);
        const ai = fixture.ai;
        ai.think(fixture.tileMap);
        ai.update(1);
        expect(ai.canSeePlayer).equal(true);
        expect(fixture.movement.speed).equal(CHASE_SPEED);
        expect(fixture.movement.direction.x).greaterThan(0);
        expect(fixture.zombie.pos.direction).closeTo(0, CLOSE);
    });

    test('sees the player anywhere inside its view cone, not just straight ahead', () => {
        const fixture = setUp(OPEN_ROOM, 1, 3, 5, 0);
        fixture.ai.think(fixture.tileMap);
        expect(fixture.ai.canSeePlayer).equal(true);
    });

    test('does not notice a player standing behind it', () => {
        const fixture = setUp(OPEN_ROOM, 6, 3, 2, 3, FACING_RIGHT);
        const ai = fixture.ai;
        ai.think(fixture.tileMap);
        ai.update(1);
        expect(ai.canSeePlayer).equal(false);
        expect(fixture.movement.speed).equal(WANDER_SPEED);
    });

    test('does not notice a player off to its side, outside its field of view', () => {
        const fixture = setUp(OPEN_ROOM, 3, 6, 4, 0, FACING_RIGHT);
        const sideAngle = Math.atan2(tileCentre(0) - tileCentre(6), tileCentre(4) - tileCentre(3));
        expect(Math.abs(sideAngle)).greaterThan(FIELD_OF_VIEW_HALF_ANGLE);
        fixture.ai.think(fixture.tileMap);
        expect(fixture.ai.canSeePlayer).equal(false);
    });

    test('sees exactly as far as its sight distance and no further', () => {
        const row: string[] = ['.'.repeat(14)];
        const inReach = setUp(row, 0, 0, 10, 0);
        inReach.ai.think(inReach.tileMap);
        expect(inReach.ai.canSeePlayer).equal(true);

        const outOfReach = setUp(row, 0, 0, 11, 0);
        outOfReach.ai.think(outOfReach.tileMap);
        expect(outOfReach.ai.canSeePlayer).equal(false);
    });

    test('cannot see the player through walls and wanders slowly instead', () => {
        const fixture = setUp(WALLED_ROOM, 3, 3, 12, 3);
        const ai = fixture.ai;
        ai.think(fixture.tileMap);
        ai.update(1);
        expect(ai.canSeePlayer).equal(false);
        expect(fixture.movement.speed).equal(WANDER_SPEED);
    });

    test('heads at chase speed for where it last saw the player once they slip out of view', () => {
        const fixture = setUp(WALLED_ROOM, 1, 3, 5, 3);
        const ai = fixture.ai, player = fixture.player, movement = fixture.movement;
        ai.think(fixture.tileMap);
        const lastSeenX = player.pos.x, lastSeenY = player.pos.y;

        player.pos.set(tileCentre(12), tileCentre(0));
        ai.think(fixture.tileMap);
        ai.update(1);

        expect(ai.canSeePlayer).equal(false);
        expect(ai.isSearching).equal(true);
        expect(ai.lastSeen.x).equal(lastSeenX);
        expect(ai.lastSeen.y).equal(lastSeenY);
        expect(movement.speed).equal(CHASE_SPEED);
        expect(movement.direction.x).greaterThan(0);
        expect(movement.direction.y).closeTo(0, CLOSE);
        expect(fixture.zombie.pos.direction).closeTo(0, CLOSE);
    });

    test('goes back to wandering once it reaches the last seen position and the player is gone', () => {
        const fixture = setUp(WALLED_ROOM, 1, 3, 5, 3);
        const ai = fixture.ai;
        ai.think(fixture.tileMap);
        fixture.player.pos.set(tileCentre(12), tileCentre(0));
        fixture.zombie.pos.set(tileCentre(5), tileCentre(3));

        ai.think(fixture.tileMap);
        ai.update(1);

        expect(ai.isSearching).equal(false);
        expect(fixture.movement.speed).equal(WANDER_SPEED);
    });

    test('gives up on a last seen position it cannot reach in time', () => {
        const fixture = setUp(WALLED_ROOM, 1, 3, 5, 3);
        const ai = fixture.ai;
        ai.think(fixture.tileMap);
        fixture.player.pos.set(tileCentre(12), tileCentre(0));

        ai.update(MAX_SEARCH_TIME);
        ai.think(fixture.tileMap);
        expect(ai.isSearching).equal(true);

        ai.update(1);
        ai.think(fixture.tileMap);
        ai.update(1);
        expect(ai.isSearching).equal(false);
        expect(fixture.movement.speed).equal(WANDER_SPEED);
    });

    test('keeps facing the player while chasing, so a moving player stays in view', () => {
        const fixture = setUp(OPEN_ROOM, 1, 3, 6, 3);
        const ai = fixture.ai, player = fixture.player;
        ai.think(fixture.tileMap);
        player.pos.set(tileCentre(6), tileCentre(5));
        ai.update(1);
        expect(fixture.zombie.pos.direction).closeTo(Math.atan2(tileCentre(5) - tileCentre(3), tileCentre(6) - tileCentre(1)), CLOSE);

        player.pos.set(tileCentre(6), tileCentre(6));
        ai.think(fixture.tileMap);
        expect(ai.canSeePlayer).equal(true);
    });

    test('forgets what it saw and faces a random way when reused from a pool', () => {
        const fixture = setUp(['......'], 0, 0, 5, 0, FACING_LEFT);
        const ai = fixture.ai;
        ai.think(fixture.tileMap);
        ai.reset();
        ai.update(1);
        expect(ai.canSeePlayer).equal(false);
        expect(ai.isSearching).equal(false);
        expect(fixture.movement.speed).equal(WANDER_SPEED);
        expect(fixture.zombie.pos.direction).greaterThanOrEqual(0);
        expect(fixture.zombie.pos.direction).lessThan(Math.PI * 2);
    });

    test('draws its view cone in the debug view, plus a line to where it last saw the player', () => {
        const fixture = setUp(WALLED_ROOM, 1, 3, 5, 3);
        const ai = fixture.ai;
        const wandering = new DebugShapes();
        ai.drawDebug(wandering);
        expect(countShapes(wandering, DebugShape.CONE)).equal(1);
        expect(countShapes(wandering, DebugShape.LINE)).equal(0);

        ai.think(fixture.tileMap);
        fixture.player.pos.set(tileCentre(12), tileCentre(0));
        ai.think(fixture.tileMap);
        const searching = new DebugShapes();
        ai.drawDebug(searching);
        expect(countShapes(searching, DebugShape.CONE)).equal(1);
        expect(countShapes(searching, DebugShape.LINE)).greaterThan(0);
    });
});

describe('AISystem', () => {
    test('lets a limited number of active zombies think each frame, in turn', () => {
        thoughts = [];
        const tileMap = new TileMap(chunksFromRows(['......']));
        const system = new AISystem(tileMap);
        for (let i = 0; i < 10; i++) {
            const zombie = new Entity(EntityKind.ZOMBIE, new Point(0, 0, 0), new Box(1, 1));
            zombie.addComponent(new AI(new RecordingBrain(i)));
            zombie.build();
            if (i === 3) zombie.active = false;
            system.add(zombie);
        }
        system.update(1);
        expect<i32[]>(thoughts).equal([0, 1, 2, 4, 5, 6, 7, 8]);
        system.update(1);
        expect<i32[]>(thoughts.slice(8)).equal([9, 0, 1, 2, 4, 5, 6, 7]);
    });
});
