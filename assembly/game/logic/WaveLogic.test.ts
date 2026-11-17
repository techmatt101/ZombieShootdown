import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { WaveLogic } from './WaveLogic';
import { GameLogic, GameOverListener } from './GameLogic';
import { EngineEvent, EngineEvents, INTS_PER_EVENT } from '../EngineEvents';
import { Entity, EntityKind } from '../../core/Entity';
import { spawnPlayer } from '../../core/factories/PlayerFactory';
import { TopDownLevel } from '../../core/level/TopDownLevel';
import { Systems } from '../../core/systems/System';
import { Camera } from '../../lib/Camera';
import { InputState } from '../../lib/InputState';
import { Vector } from '../../lib/geometry/Vector';
import { generatedChunks } from '../../testing/worldFixtures';
import { CHUNK_SIZE, TILE_SIZE } from '../../world/constants';
import { Random } from '../../world/random';
import { TileMap } from '../../world/TileMap';
import { ChunkStreamer } from '../../world/ChunkStreamer';

const SCREEN_CENTRE_X: f64 = 600;
const SCREEN_CENTRE_Y: f64 = 300;

class CountGameOvers extends GameOverListener {
    count: i32 = 0;

    onGameOver(logic: GameLogic): void {
        this.count++;
    }
}

class WaveFixture {
    chunks: ChunkStreamer = generatedChunks(21, 3);
    tileMap: TileMap = new TileMap(this.chunks);
    camera: Camera = new Camera(SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
    events: EngineEvents = new EngineEvents();
    level: TopDownLevel = new TopDownLevel(this.chunks, this.tileMap, this.camera, new Systems());
    player: Entity = spawnPlayer(this.tileMap.spawnPoint(new Vector()), new InputState());
    logic: WaveLogic = new WaveLogic(this.level, new Random(5), this.events);

    zombies(): Entity[] {
        const zombies: Entity[] = [];
        const entities = this.level.getEntities();
        for (let i = 0; i < entities.length; i++) {
            if (entities[i].kind === EntityKind.ZOMBIE && entities[i].active) zombies.push(entities[i]);
        }
        return zombies;
    }

    countOf(kind: EntityKind): i32 {
        let count = 0;
        const entities = this.level.getEntities();
        for (let i = 0; i < entities.length; i++) {
            if (entities[i].kind === kind && entities[i].active) count++;
        }
        return count;
    }

    lastWaveStarted(): i32 {
        let at = -1;
        for (let i = 0; i < this.events.count; i++) {
            if (this.events.data[i * INTS_PER_EVENT] === EngineEvent.WAVE_STARTED) at = i * INTS_PER_EVENT;
        }
        return at;
    }
}

function setUp(): WaveFixture {
    const fixture = new WaveFixture();
    fixture.camera.setTarget(fixture.player.pos);
    fixture.camera.jumpToTarget();
    fixture.logic.start(fixture.player);
    return fixture;
}

function killAll(zombies: Entity[]): void {
    for (let i = 0; i < zombies.length; i++) {
        zombies[i].components.health!.take(1000);
    }
}

describe('WaveLogic', () => {
    test('ends the game once when the player dies', () => {
        const fixture = setUp();
        const gameOvers = new CountGameOvers();
        fixture.logic.onGameOver(gameOvers);
        fixture.player.components.health!.take(1000);
        fixture.player.components.health!.take(1000);
        expect(gameOvers.count).equal(1);
    });

    test('starts wave one with zombies off screen, on open floor', () => {
        const fixture = setUp();
        expect(fixture.logic.wave).equal(1);
        const spawned = fixture.zombies();
        expect(spawned.length).equal(4);
        for (let i = 0; i < spawned.length; i++) {
            expect(fixture.camera.isInCurrentView(spawned[i].pos, 0)).equal(false);
            expect(fixture.tileMap.isSolidTile(<i32>Math.floor(spawned[i].pos.x / TILE_SIZE), <i32>Math.floor(spawned[i].pos.y / TILE_SIZE))).equal(false);
        }
        const started = fixture.lastWaveStarted();
        expect(started).greaterThanOrEqual(0);
        expect(fixture.events.data[started + 1]).equal(1);
        expect(fixture.events.data[started + 2]).equal(4);
    });

    test('scores kills and starts a bigger wave once every zombie is dead', () => {
        const fixture = setUp();
        killAll(fixture.zombies());
        expect(fixture.logic.score).equal(4 * 10 + 100);
        expect(fixture.logic.wave).equal(2);
        expect(fixture.zombies().length).equal(6);
        expect(fixture.countOf(EntityKind.DEAD_ZOMBIE)).equal(4);
        const started = fixture.lastWaveStarted();
        expect(fixture.events.data[started + 1]).equal(2);
        expect(fixture.events.data[started + 2]).equal(6);
    });

    test('revives recycled zombies at full health', () => {
        const fixture = setUp();
        killAll(fixture.zombies());
        const next = fixture.zombies();
        for (let i = 0; i < next.length; i++) {
            expect(next[i].components.health!.value).equal(100);
            expect(next[i].components.health!.isDead).equal(false);
        }
    });

    test('moves zombies out of a chunk that unloads, back near the player', () => {
        const fixture = setUp();
        const stranded = fixture.zombies()[0];
        stranded.pos.set(CHUNK_SIZE * 3 + 10, 10);
        fixture.chunks.unload(fixture.chunks.chunkAt(3, 0)!);
        expect(<i32>Math.floor(stranded.pos.x / CHUNK_SIZE)).notEqual(3);
        const player = fixture.player.pos;
        expect(Math.hypot(stranded.pos.x - player.x, stranded.pos.y - player.y)).lessThanOrEqual(1400);
        expect(stranded.pos.equals(new Vector(CHUNK_SIZE * 3 + 10, 10))).equal(false);
    });
});
