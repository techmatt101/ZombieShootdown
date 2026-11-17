import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { AmbientLogic } from './AmbientLogic';
import { GameLogic, GameOverListener } from './GameLogic';
import { Entity, EntityKind } from '../../core/Entity';
import { spawnPlayer } from '../../core/factories/PlayerFactory';
import { TopDownLevel } from '../../core/level/TopDownLevel';
import { Systems } from '../../core/systems/System';
import { Camera } from '../../lib/Camera';
import { InputState } from '../../lib/InputState';
import { Vector } from '../../lib/geometry/Vector';
import { generatedChunk } from '../../testing/worldFixtures';
import { Chunk } from '../../world/Chunk';
import { ChunkStreamer } from '../../world/ChunkStreamer';
import { Random } from '../../world/random';
import { TileMap } from '../../world/TileMap';

const SEED: i32 = 8;
const SCREEN_CENTRE_X: f64 = 600;
const SCREEN_CENTRE_Y: f64 = 300;

class CountGameOvers extends GameOverListener {
    count: i32 = 0;

    onGameOver(logic: GameLogic): void {
        this.count++;
    }
}

class AmbientFixture {
    chunks: ChunkStreamer = new ChunkStreamer(SEED);
    tileMap: TileMap = new TileMap(this.chunks);
    camera: Camera = new Camera(SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
    level: TopDownLevel = new TopDownLevel(this.chunks, this.tileMap, this.camera, new Systems());
    logic: AmbientLogic = new AmbientLogic(this.level, new Random(5));
    player: Entity = spawnPlayer(new Vector(0, 0), new InputState());

    zombies(): Entity[] {
        return this.activeOf(EntityKind.ZOMBIE);
    }

    activeOf(kind: EntityKind): Entity[] {
        const found: Entity[] = [];
        const entities = this.level.getEntities();
        for (let i = 0; i < entities.length; i++) {
            if (entities[i].kind === kind && entities[i].active) found.push(entities[i]);
        }
        return found;
    }

    load(chunk: Chunk): Chunk {
        return this.chunks.load(chunk)!;
    }

    unload(cx: i32, cy: i32): void {
        this.chunks.unload(this.chunks.chunkAt(cx, cy)!);
    }
}

function chunkWithZombies(cx: i32): Chunk {
    const chunk = generatedChunk(SEED, cx, 1);
    expect(chunk.zombieSpawnFloats).greaterThan(0);
    return chunk;
}

function setUp(): AmbientFixture {
    return new AmbientFixture();
}

describe('AmbientLogic', () => {
    test('ends the game when the player dies, and not after the listener is removed', () => {
        const fixture = setUp();
        fixture.logic.start(fixture.player);
        const gameOvers = new CountGameOvers();
        fixture.logic.onGameOver(gameOvers);
        const health = fixture.player.components.health!;
        health.take(1000);
        expect(gameOvers.count).equal(1);
        fixture.logic.offGameOver(gameOvers);
        health.set(10);
        health.take(1000);
        expect(gameOvers.count).equal(1);
    });

    test('waits for the player, then fills every loaded chunk with its zombies', () => {
        const fixture = setUp();
        const chunk = fixture.load(chunkWithZombies(2));
        expect(fixture.zombies().length).equal(0);
        fixture.logic.start(fixture.player);
        expect(fixture.zombies().length).equal(chunk.zombieSpawnFloats / 2);
        const gameLogic: GameLogic = fixture.logic;
        expect(gameLogic.hasWaves).equal(false);
    });

    test('adds zombies as chunks load and removes them as chunks unload', () => {
        const fixture = setUp();
        fixture.logic.start(fixture.player);
        const chunk = fixture.load(chunkWithZombies(2));
        const count = chunk.zombieSpawnFloats / 2;
        expect(fixture.zombies().length).equal(count);
        fixture.unload(2, 1);
        expect(fixture.zombies().length).equal(0);
        fixture.load(chunkWithZombies(2));
        expect(fixture.zombies().length).equal(count);
    });

    test('keeps killed zombies dead when their chunk comes back, and scores the kill', () => {
        const fixture = setUp();
        fixture.logic.start(fixture.player);
        const chunk = fixture.load(chunkWithZombies(2));
        const count = chunk.zombieSpawnFloats / 2;
        fixture.zombies()[0].components.health!.take(1000);
        expect(fixture.logic.score).equal(10);
        expect(fixture.zombies().length).equal(count - 1);
        expect(fixture.activeOf(EntityKind.DEAD_ZOMBIE).length).equal(1);

        fixture.unload(2, 1);
        fixture.load(chunkWithZombies(2));
        expect(fixture.zombies().length).equal(count - 1);
    });

    test('releases zombies by where they are now, not where they spawned', () => {
        const fixture = setUp();
        fixture.logic.start(fixture.player);
        fixture.load(chunkWithZombies(2));
        const wanderer = fixture.zombies()[0];
        wanderer.pos.set(-5000, -5000);
        fixture.unload(2, 1);
        expect(wanderer.active).equal(true);
    });
});
