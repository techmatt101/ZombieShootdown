import { describe, expect, it } from 'vitest';
import type { Entity } from 'apparatus/sim/core/Entity';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { InputState } from 'apparatus/sim/input/InputState';
import { Listener } from 'apparatus/sim/util/Signal';
import { Random } from 'apparatus/contract/math/random';
import { CHUNK_SIZE, TILE_SIZE } from 'apparatus/contract/world/constants';
import { NUMBERS_PER_EVENT, ZsEvent, ZsEvents } from '../../contract/game/ZsEvents';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS } from '../../contract/input/ZsAction';
import { spawnPlayer } from '../entities/player';
import { ZsKind } from '../entities/zsEntity';
import { spawnPoint } from '../level/spawnPoint';
import { generatedChunks, levelOn } from '../testing/zsFixtures';
import type { LevelFixture } from '../testing/zsFixtures';
import { slotsOf } from '../ZsSlots';
import type { GameLogic } from './GameLogic';
import { WaveLogic } from './WaveLogic';

class CountGameOvers extends Listener<GameLogic> {
    count = 0;

    hear(logic : GameLogic) : void {
        this.count++;
    }
}

interface WaveFixture {
    world : LevelFixture;
    events : ZsEvents;
    player : Entity;
    logic : WaveLogic;
}

function setUp() : WaveFixture {
    const world = levelOn(generatedChunks(21, 3));
    const events = new ZsEvents();
    const player = spawnPlayer(new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS));
    spawnPoint(world.tileMap, player.pos);
    const logic = new WaveLogic(world.level, new Random(5), events);
    world.camera.setTarget(player.pos);
    world.camera.jumpToTarget();
    logic.start(player);
    return { world, events, player, logic };
}

function zombies(fixture : WaveFixture) : Entity[] {
    return fixture.world.activeOf(ZsKind.ZOMBIE);
}

function lastWaveStarted(events : ZsEvents) : number {
    let at = -1;
    for (let i = 0; i < events.count; i++) {
        if (events.numbers[i * NUMBERS_PER_EVENT] === ZsEvent.WAVE_STARTED) at = i * NUMBERS_PER_EVENT;
    }
    return at;
}

function killAll(dying : Entity[]) : void {
    for (let i = 0; i < dying.length; i++) {
        slotsOf(dying[i]).health!.take(1000);
    }
}

describe('WaveLogic', () => {
    it('ends the game once when the player dies', () => {
        const fixture = setUp();
        const gameOvers = new CountGameOvers();
        fixture.logic.gameOver.on(gameOvers);
        slotsOf(fixture.player).health!.take(1000);
        slotsOf(fixture.player).health!.take(1000);
        expect(gameOvers.count).toBe(1);
    });

    it('starts wave one with zombies off screen, on open floor', () => {
        const fixture = setUp();
        expect(fixture.logic.wave).toBe(1);
        const spawned = zombies(fixture);
        expect(spawned.length).toBe(4);
        for (let i = 0; i < spawned.length; i++) {
            expect(fixture.world.camera.isInCurrentView(spawned[i].pos, 0)).toBe(false);
            expect(fixture.world.tileMap.isSolidTile(Math.floor(spawned[i].pos.x / TILE_SIZE), Math.floor(spawned[i].pos.y / TILE_SIZE))).toBe(false);
        }
        const started = lastWaveStarted(fixture.events);
        expect(started).toBeGreaterThanOrEqual(0);
        expect(fixture.events.numbers[started + 1]).toBe(1);
        expect(fixture.events.numbers[started + 2]).toBe(4);
    });

    it('scores kills and starts a bigger wave once every zombie is dead', () => {
        const fixture = setUp();
        killAll(zombies(fixture));
        expect(fixture.logic.score).toBe(4 * 10 + 100);
        expect(fixture.logic.wave).toBe(2);
        expect(zombies(fixture).length).toBe(6);
        expect(fixture.world.activeOf(ZsKind.DEAD_ZOMBIE).length).toBe(4);
        const started = lastWaveStarted(fixture.events);
        expect(fixture.events.numbers[started + 1]).toBe(2);
        expect(fixture.events.numbers[started + 2]).toBe(6);
    });

    it('revives recycled zombies at full health', () => {
        const fixture = setUp();
        killAll(zombies(fixture));
        const next = zombies(fixture);
        for (let i = 0; i < next.length; i++) {
            expect(slotsOf(next[i]).health!.value).toBe(100);
            expect(slotsOf(next[i]).health!.isDead).toBe(false);
        }
    });

    it('moves zombies out of a chunk that unloads, back near the player', () => {
        const fixture = setUp();
        const stranded = zombies(fixture)[0];
        stranded.pos.set(CHUNK_SIZE * 3 + 10, 10);
        fixture.world.unload(3, 0);
        expect(Math.floor(stranded.pos.x / CHUNK_SIZE)).not.toBe(3);
        const player = fixture.player.pos;
        expect(Math.hypot(stranded.pos.x - player.x, stranded.pos.y - player.y)).toBeLessThanOrEqual(1400);
        expect(stranded.pos.equal(new Vector(CHUNK_SIZE * 3 + 10, 10))).toBe(false);
    });
});
