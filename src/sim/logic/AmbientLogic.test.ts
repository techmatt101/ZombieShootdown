import { describe, expect, it } from 'vitest';
import type { Entity } from 'apparatus/sim/core/Entity';
import { InputState } from 'apparatus/sim/input/InputState';
import { Listener } from 'apparatus/sim/util/Signal';
import { Random } from 'apparatus/contract/math/random';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS } from '../../contract/input/ZsAction';
import { FLOATS_PER_ZOMBIE_SPAWN } from '../../contract/world/ZsChunkData';
import type { ZsChunkData } from '../../contract/world/ZsChunkData';
import { spawnPlayer } from '../entities/player';
import { ZsKind } from '../entities/zsEntity';
import { generatedChunk, levelOn } from '../testing/zsFixtures';
import type { LevelFixture } from '../testing/zsFixtures';
import { slotsOf } from '../ZsSlots';
import { AmbientLogic } from './AmbientLogic';
import type { GameLogic } from './GameLogic';

const SEED = 8;

class CountGameOvers extends Listener<GameLogic> {
    count = 0;

    hear(logic : GameLogic) : void {
        this.count++;
    }
}

interface AmbientFixture {
    world : LevelFixture;
    logic : AmbientLogic;
    player : Entity;
}

function setUp() : AmbientFixture {
    const world = levelOn();
    const logic = new AmbientLogic(world.level, new Random(5));
    const player = spawnPlayer(new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS));
    return { world, logic, player };
}

function zombies(fixture : AmbientFixture) : Entity[] {
    return fixture.world.activeOf(ZsKind.ZOMBIE);
}

function chunkWithZombies(cx : number) : ZsChunkData {
    const chunk = generatedChunk(SEED, cx, 1);
    expect(chunk.zombieSpawns.length).toBeGreaterThan(0);
    return chunk;
}

function spawnCount(chunk : ZsChunkData) : number {
    return chunk.zombieSpawns.length / FLOATS_PER_ZOMBIE_SPAWN;
}

describe('AmbientLogic', () => {
    it('ends the game when the player dies, and not after the listener is removed', () => {
        const fixture = setUp();
        fixture.logic.start(fixture.player);
        const gameOvers = new CountGameOvers();
        fixture.logic.gameOver.on(gameOvers);
        const health = slotsOf(fixture.player).health!;
        health.take(1000);
        expect(gameOvers.count).toBe(1);
        fixture.logic.gameOver.off(gameOvers);
        health.set(10);
        health.take(1000);
        expect(gameOvers.count).toBe(1);
    });

    it('waits for the player, then fills every loaded chunk with its zombies', () => {
        const fixture = setUp();
        const chunk = fixture.world.load(chunkWithZombies(2));
        expect(zombies(fixture).length).toBe(0);
        fixture.logic.start(fixture.player);
        expect(zombies(fixture).length).toBe(spawnCount(chunk));
        const gameLogic : GameLogic = fixture.logic;
        expect(gameLogic.hasWaves).toBe(false);
    });

    it('adds zombies as chunks load and removes them as chunks unload', () => {
        const fixture = setUp();
        fixture.logic.start(fixture.player);
        const chunk = fixture.world.load(chunkWithZombies(2));
        const count = spawnCount(chunk);
        expect(zombies(fixture).length).toBe(count);
        fixture.world.unload(2, 1);
        expect(zombies(fixture).length).toBe(0);
        fixture.world.load(chunkWithZombies(2));
        expect(zombies(fixture).length).toBe(count);
    });

    it('keeps killed zombies dead when their chunk comes back, and scores the kill', () => {
        const fixture = setUp();
        fixture.logic.start(fixture.player);
        const chunk = fixture.world.load(chunkWithZombies(2));
        const count = spawnCount(chunk);
        slotsOf(zombies(fixture)[0]).health!.take(1000);
        expect(fixture.logic.score).toBe(10);
        expect(zombies(fixture).length).toBe(count - 1);
        expect(fixture.world.activeOf(ZsKind.DEAD_ZOMBIE).length).toBe(1);

        fixture.world.unload(2, 1);
        fixture.world.load(chunkWithZombies(2));
        expect(zombies(fixture).length).toBe(count - 1);
    });

    it('releases zombies by where they are now, not where they spawned', () => {
        const fixture = setUp();
        fixture.logic.start(fixture.player);
        fixture.world.load(chunkWithZombies(2));
        const wanderer = zombies(fixture)[0];
        wanderer.pos.set(-5000, -5000);
        fixture.world.unload(2, 1);
        expect(wanderer.active).toBe(true);
    });
});
