import { describe, expect, it } from 'vitest';
import { Entity } from 'apparatus/sim/core/Entity';
import { AI } from 'apparatus/sim/core/components/AI';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { AISystem } from 'apparatus/sim/core/systems/AISystem';
import type { IAI } from 'apparatus/sim/core/ai/IAI';
import { Box } from 'apparatus/sim/geometry/Box';
import { Point } from 'apparatus/sim/geometry/Point';
import { TileMap } from 'apparatus/sim/world/TileMap';
import { TILE_SIZE } from 'apparatus/contract/world/constants';
import { DEBUG_SHAPE_STRIDE, DebugShapeKind, DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import type { ZsChunkData } from '../../contract/world/ZsChunkData';
import { ZsKind, zsEntity } from '../entities/zsEntity';
import { chunksFromRows, tileCentre } from '../testing/zsFixtures';
import { FIELD_OF_VIEW_HALF_ANGLE, MAX_SEARCH_TIME, WANDER_SPEED, ZombieAI } from './ZombieAI';

const CLOSE_DIGITS = 2;
const CHASE_SPEED = 20;
const SIGHT_DISTANCE = TILE_SIZE * 10;
const FACING_RIGHT = 0;
const FACING_LEFT = Math.PI;
const AI_SEED = 1;
const OPEN_ROOM = ['..............', '..............', '..............', '..............', '..............', '..............', '..............'];
const WALLED_ROOM = ['.......#......', '.......#......', '.......#......', '.......#......', '.......#......', '.......#......', '.......#......'];

interface ZombieFixture {
    tileMap : TileMap<ZsChunkData>;
    player : Entity;
    zombie : Entity;
    movement : Movement;
    ai : ZombieAI;
}

function setUp(rows : string[], zombieTileX : number, zombieTileY : number, playerTileX : number, playerTileY : number, facing : number = FACING_RIGHT) : ZombieFixture {
    const tileMap = new TileMap<ZsChunkData>(chunksFromRows(rows));
    const player = zsEntity(ZsKind.PLAYER, new Point(tileCentre(playerTileX), tileCentre(playerTileY), 0), new Box(48, 48));
    const zombie = zsEntity(ZsKind.ZOMBIE, new Point(tileCentre(zombieTileX), tileCentre(zombieTileY), facing), new Box(48, 48));
    const movement = zombie.addComponent(new Movement(zombie.pos, CHASE_SPEED, 1));
    const ai = new ZombieAI(zombie, player, tileMap, CHASE_SPEED, SIGHT_DISTANCE, AI_SEED);
    zombie.addComponent(new AI(ai));
    zombie.build();
    return { tileMap, player, zombie, movement, ai };
}

function countShapes(debug : DebugShapeList, kind : DebugShapeKind) : number {
    let count = 0;
    for (let i = 0; i < debug.count; i++) {
        if (debug.numbers[i * DEBUG_SHAPE_STRIDE] === kind) count++;
    }
    return count;
}

let thoughts : number[] = [];

class RecordingBrain implements IAI {
    readonly #index : number;

    constructor(index : number) {
        this.#index = index;
    }

    think() : void {
        thoughts.push(this.#index);
    }

    update(dt : number) : void {}

    reset() : void {}

    drawDebug(debug : DebugShapeList) : void {}
}

describe('ZombieAI', () => {
    it('chases at its own chase speed when the player is in its field of view', () => {
        const fixture = setUp(['......'], 0, 0, 5, 0);
        const ai = fixture.ai;
        ai.think();
        ai.update(1);
        expect(ai.canSeePlayer).toBe(true);
        expect(fixture.movement.speed).toBe(CHASE_SPEED);
        expect(fixture.movement.direction.x).toBeGreaterThan(0);
        expect(fixture.zombie.pos.direction).toBeCloseTo(0, CLOSE_DIGITS);
    });

    it('sees the player anywhere inside its view cone, not just straight ahead', () => {
        const fixture = setUp(OPEN_ROOM, 1, 3, 5, 0);
        fixture.ai.think();
        expect(fixture.ai.canSeePlayer).toBe(true);
    });

    it('does not notice a player standing behind it', () => {
        const fixture = setUp(OPEN_ROOM, 6, 3, 2, 3, FACING_RIGHT);
        const ai = fixture.ai;
        ai.think();
        ai.update(1);
        expect(ai.canSeePlayer).toBe(false);
        expect(fixture.movement.speed).toBe(WANDER_SPEED);
    });

    it('does not notice a player off to its side, outside its field of view', () => {
        const fixture = setUp(OPEN_ROOM, 3, 6, 4, 0, FACING_RIGHT);
        const sideAngle = Math.atan2(tileCentre(0) - tileCentre(6), tileCentre(4) - tileCentre(3));
        expect(Math.abs(sideAngle)).toBeGreaterThan(FIELD_OF_VIEW_HALF_ANGLE);
        fixture.ai.think();
        expect(fixture.ai.canSeePlayer).toBe(false);
    });

    it('sees exactly as far as its sight distance and no further', () => {
        const row = ['.'.repeat(14)];
        const inReach = setUp(row, 0, 0, 10, 0);
        inReach.ai.think();
        expect(inReach.ai.canSeePlayer).toBe(true);

        const outOfReach = setUp(row, 0, 0, 11, 0);
        outOfReach.ai.think();
        expect(outOfReach.ai.canSeePlayer).toBe(false);
    });

    it('cannot see the player through walls and wanders slowly instead', () => {
        const fixture = setUp(WALLED_ROOM, 3, 3, 12, 3);
        const ai = fixture.ai;
        ai.think();
        ai.update(1);
        expect(ai.canSeePlayer).toBe(false);
        expect(fixture.movement.speed).toBe(WANDER_SPEED);
    });

    it('heads at chase speed for where it last saw the player once they slip out of view', () => {
        const fixture = setUp(WALLED_ROOM, 1, 3, 5, 3);
        const ai = fixture.ai, player = fixture.player, movement = fixture.movement;
        ai.think();
        const lastSeenX = player.pos.x, lastSeenY = player.pos.y;

        player.pos.set(tileCentre(12), tileCentre(0));
        ai.think();
        ai.update(1);

        expect(ai.canSeePlayer).toBe(false);
        expect(ai.isSearching).toBe(true);
        expect(ai.lastSeen.x).toBe(lastSeenX);
        expect(ai.lastSeen.y).toBe(lastSeenY);
        expect(movement.speed).toBe(CHASE_SPEED);
        expect(movement.direction.x).toBeGreaterThan(0);
        expect(movement.direction.y).toBeCloseTo(0, CLOSE_DIGITS);
        expect(fixture.zombie.pos.direction).toBeCloseTo(0, CLOSE_DIGITS);
    });

    it('goes back to wandering once it reaches the last seen position and the player is gone', () => {
        const fixture = setUp(WALLED_ROOM, 1, 3, 5, 3);
        const ai = fixture.ai;
        ai.think();
        fixture.player.pos.set(tileCentre(12), tileCentre(0));
        fixture.zombie.pos.set(tileCentre(5), tileCentre(3));

        ai.think();
        ai.update(1);

        expect(ai.isSearching).toBe(false);
        expect(fixture.movement.speed).toBe(WANDER_SPEED);
    });

    it('gives up on a last seen position it cannot reach in time', () => {
        const fixture = setUp(WALLED_ROOM, 1, 3, 5, 3);
        const ai = fixture.ai;
        ai.think();
        fixture.player.pos.set(tileCentre(12), tileCentre(0));

        ai.update(MAX_SEARCH_TIME);
        ai.think();
        expect(ai.isSearching).toBe(true);

        ai.update(1);
        ai.think();
        ai.update(1);
        expect(ai.isSearching).toBe(false);
        expect(fixture.movement.speed).toBe(WANDER_SPEED);
    });

    it('keeps facing the player while chasing, so a moving player stays in view', () => {
        const fixture = setUp(OPEN_ROOM, 1, 3, 6, 3);
        const ai = fixture.ai, player = fixture.player;
        ai.think();
        player.pos.set(tileCentre(6), tileCentre(5));
        ai.update(1);
        expect(fixture.zombie.pos.direction).toBeCloseTo(Math.atan2(tileCentre(5) - tileCentre(3), tileCentre(6) - tileCentre(1)), CLOSE_DIGITS);

        player.pos.set(tileCentre(6), tileCentre(6));
        ai.think();
        expect(ai.canSeePlayer).toBe(true);
    });

    it('forgets what it saw and faces a random way when reused from a pool', () => {
        const fixture = setUp(['......'], 0, 0, 5, 0, FACING_LEFT);
        const ai = fixture.ai;
        ai.think();
        ai.reset();
        ai.update(1);
        expect(ai.canSeePlayer).toBe(false);
        expect(ai.isSearching).toBe(false);
        expect(fixture.movement.speed).toBe(WANDER_SPEED);
        expect(fixture.zombie.pos.direction).toBeGreaterThanOrEqual(0);
        expect(fixture.zombie.pos.direction).toBeLessThan(Math.PI * 2);
    });

    it('draws its view cone in the debug view, plus a line to where it last saw the player', () => {
        const fixture = setUp(WALLED_ROOM, 1, 3, 5, 3);
        const ai = fixture.ai;
        const wandering = new DebugShapeList();
        fixture.zombie.drawDebug(wandering);
        expect(countShapes(wandering, DebugShapeKind.CONE)).toBe(1);
        expect(countShapes(wandering, DebugShapeKind.LINE)).toBe(0);

        ai.think();
        fixture.player.pos.set(tileCentre(12), tileCentre(0));
        ai.think();
        const searching = new DebugShapeList();
        fixture.zombie.drawDebug(searching);
        expect(countShapes(searching, DebugShapeKind.CONE)).toBe(1);
        expect(countShapes(searching, DebugShapeKind.LINE)).toBeGreaterThan(0);
    });
});

describe('AISystem', () => {
    it('lets a limited number of active zombies think each frame, in turn', () => {
        thoughts = [];
        const system = new AISystem();
        for (let i = 0; i < 10; i++) {
            const zombie = zsEntity(ZsKind.ZOMBIE, new Point(0, 0, 0), new Box(1, 1));
            zombie.addComponent(new AI(new RecordingBrain(i)));
            zombie.build();
            if (i === 3) zombie.active = false;
            system.add(zombie);
        }
        system.update(1);
        expect(thoughts).toEqual([0, 1, 2, 4, 5, 6, 7, 8]);
        system.update(1);
        expect(thoughts.slice(8)).toEqual([9, 0, 1, 2, 4, 5, 6, 7]);
    });
});
