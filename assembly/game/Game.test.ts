import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Game, GameMode } from './Game';
import { EngineEvent, INTS_PER_EVENT } from './EngineEvents';
import { AmbientLogic } from './logic/AmbientLogic';
import { DeadBodies } from './logic/DeadBodies';
import { Entity, EntityKind } from '../core/Entity';
import { FALLING_BODY_X } from '../core/factories/EnemyFactory';
import { Point } from '../lib/geometry/Point';
import { CHUNK_SIZE, tileOf } from '../world/constants';

const SEED: i32 = 1234;
const SCREEN_CENTRE_X: f64 = 600;
const SCREEN_CENTRE_Y: f64 = 300;
const STRIDE: f64 = CHUNK_SIZE / 2;
const MOST_SETTLING_UPDATES: i32 = 64;

let game: Game | null = null;

function startSession(mode: GameMode): Game {
    const started = new Game(SEED, mode, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
    game = started;
    return started;
}

function session(): Game {
    return game!;
}

function ambient(): AmbientLogic {
    return session().logic as AmbientLogic;
}

function countOf(kind: EntityKind): i32 {
    const entities = session().entities();
    let count = 0;
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].active && entities[i].kind === kind) count++;
    }
    return count;
}

function firstOf(kind: EntityKind): Entity | null {
    const entities = session().entities();
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].active && entities[i].kind === kind) return entities[i];
    }
    return null;
}

function activeAt(kind: EntityKind, x: f64, y: f64): Entity | null {
    const entities = session().entities();
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.active && entity.kind === kind && entity.pos.x === x && entity.pos.y === y) return entity;
    }
    return null;
}

function eventsSeen(type: EngineEvent): i32 {
    const events = session().events;
    let seen = 0;
    for (let i = 0; i < events.count; i++) {
        if (events.data[i * INTS_PER_EVENT] === type) seen++;
    }
    return seen;
}

function killAllZombies(): void {
    const zombies: Entity[] = [];
    const entities = session().entities();
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.active && entity.kind === EntityKind.ZOMBIE) zombies.push(entity);
    }
    for (let i = 0; i < zombies.length; i++) zombies[i].components.health!.take(1000);
}

function streamAroundPlayer(): void {
    const current = session();
    current.chunks!.update(current.player.pos, current.camera.halfView.x, current.camera.halfView.y);
}

function settleStreaming(): void {
    const chunks = session().chunks!;
    for (let i = 0; i < MOST_SETTLING_UPDATES; i++) {
        const version = chunks.version;
        streamAroundPlayer();
        if (chunks.version === version) return;
    }
}

function walkPlayerTo(x: f64, y: f64): void {
    const pos = session().player.pos;
    let atX = pos.x, atY = pos.y;
    while (atX !== x || atY !== y) {
        atX = Math.abs(x - atX) <= STRIDE ? x : atX + (x > atX ? STRIDE : -STRIDE);
        atY = Math.abs(y - atY) <= STRIDE ? y : atY + (y > atY ? STRIDE : -STRIDE);
        pos.set(atX, atY);
        streamAroundPlayer();
    }
    settleStreaming();
}

function walkAwayAndBack(): void {
    const pos = session().player.pos;
    const startX = pos.x, startY = pos.y;
    walkPlayerTo(CHUNK_SIZE * 40, startY);
    walkPlayerTo(startX, startY);
}

function aliveZombieKeys(): u64[] {
    const keys: u64[] = [];
    const entities = session().entities();
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.active && entity.kind === EntityKind.ZOMBIE) keys.push(ambient().spawnKeyOfZombie(entity));
    }
    return keys;
}

function hasZombieWithKey(key: u64): bool {
    const entities = session().entities();
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.active && entity.kind === EntityKind.ZOMBIE && ambient().spawnKeyOfZombie(entity) === key) return true;
    }
    return false;
}

describe('session', () => {
    test('starts the player on open floor with the world loaded around them and tells the shell', () => {
        const current = startSession(GameMode.AMBIENT);
        expect(current.chunks!.chunkAt(0, 0)).notNull();
        expect(eventsSeen(EngineEvent.CHUNK_LOADED)).greaterThan(0);
        const player = current.player.pos;
        expect(player.x).greaterThan(0);
        expect(player.x).lessThan(CHUNK_SIZE);
        expect(current.tileMap.isSolidTile(tileOf(player.x), tileOf(player.y))).equal(false);
    });

    test('runs whole frames without the player dying straight away', () => {
        const current = startSession(GameMode.WAVES);
        for (let i = 0; i < 300; i++) current.update(0.166);
        expect(current.isOver).equal(false);
    });

    test('ends the game once when the player dies', () => {
        const current = startSession(GameMode.AMBIENT);
        current.events.clear();
        current.player.components.health!.take(1000);
        current.player.components.health!.take(1000);
        expect(current.isOver).equal(true);
        expect(eventsSeen(EngineEvent.GAME_OVER)).equal(1);
    });
});

describe('wave mode', () => {
    test('starts wave one with zombies off screen, on open floor', () => {
        const current = startSession(GameMode.WAVES);
        expect(current.logic.wave).equal(1);
        expect(countOf(EntityKind.ZOMBIE)).equal(4);
        expect(eventsSeen(EngineEvent.WAVE_STARTED)).equal(1);
        const entities = current.entities();
        for (let i = 0; i < entities.length; i++) {
            const entity = entities[i];
            if (!entity.active || entity.kind !== EntityKind.ZOMBIE) continue;
            expect(current.camera.isInCurrentOrUpcomingView(entity.pos, 64)).equal(false);
            expect(current.tileMap.isSolidTile(tileOf(entity.pos.x), tileOf(entity.pos.y))).equal(false);
        }
    });

    test('scores kills and starts a bigger wave once every zombie is dead', () => {
        const current = startSession(GameMode.WAVES);
        killAllZombies();
        expect(current.logic.score).equal(4 * 10 + 100);
        expect(current.logic.wave).equal(2);
        expect(countOf(EntityKind.ZOMBIE)).equal(6);
        expect(countOf(EntityKind.DEAD_ZOMBIE)).equal(4);
    });

    test('moves zombies out of a chunk that unloads, back near the player', () => {
        startSession(GameMode.WAVES);
        const zombie = firstOf(EntityKind.ZOMBIE)!;
        zombie.pos.set(CHUNK_SIZE * 2.5, CHUNK_SIZE * 0.5);
        walkPlayerTo(-CHUNK_SIZE * 4, CHUNK_SIZE / 2);
        expect(zombie.active).equal(true);
        expect(zombie.pos.x).lessThan(CHUNK_SIZE);
    });
});

describe('ambient mode', () => {
    test('fills every loaded chunk with its zombies', () => {
        startSession(GameMode.AMBIENT);
        expect(countOf(EntityKind.ZOMBIE)).greaterThan(10);
        expect(ambient().aliveCount).equal(countOf(EntityKind.ZOMBIE));
    });

    test('removes zombies as chunks unload and brings them back when they reload', () => {
        const current = startSession(GameMode.AMBIENT);
        const before = aliveZombieKeys();
        expect(before.length).greaterThan(0);
        walkPlayerTo(CHUNK_SIZE * 40, current.player.pos.y);
        for (let i = 0; i < before.length; i++) {
            expect(hasZombieWithKey(before[i])).equal(false);
        }
        walkPlayerTo(CHUNK_SIZE / 2, CHUNK_SIZE / 2);
        for (let i = 0; i < before.length; i++) {
            expect(hasZombieWithKey(before[i])).equal(true);
        }
    });

    test('keeps killed zombies dead when their chunk comes back, and scores the kill', () => {
        const current = startSession(GameMode.AMBIENT);
        const victim = firstOf(EntityKind.ZOMBIE)!;
        const key = ambient().spawnKeyOfZombie(victim);
        victim.components.health!.take(1000);
        expect(current.logic.score).equal(10);
        walkAwayAndBack();
        expect(hasZombieWithKey(key)).equal(false);
        expect(countOf(EntityKind.ZOMBIE)).greaterThan(0);
    });
});

describe('dead bodies', () => {
    test('places bodies where zombies fell and recycles the oldest beyond its cap', () => {
        const current = startSession(GameMode.AMBIENT);
        const bodies = new DeadBodies(current.level);
        for (let i = 0; i < 70; i++) bodies.place(new Point(<f64>i, 0, 0));
        expect(bodies.count).equal(64);
        expect(countOf(EntityKind.DEAD_ZOMBIE)).equal(64);
        const first = firstOf(EntityKind.DEAD_ZOMBIE)!;
        expect(first.pos.x).equal(64);
        expect(first.components.material!.texture!.sourcePos.x).equal(FALLING_BODY_X);
    });
});

describe('spawners', () => {
    test('remember which doors were left open when a chunk is reloaded', () => {
        const current = startSession(GameMode.AMBIENT);
        const door = firstOf(EntityKind.DOOR)!;
        const doorX = door.pos.x, doorY = door.pos.y;
        door.components.door!.toggle(current.player);
        expect(door.components.door!.isOpen).equal(true);
        walkAwayAndBack();
        const reloaded = activeAt(EntityKind.DOOR, doorX, doorY);
        expect(reloaded).notNull();
        expect(reloaded!.components.door!.isOpen).equal(true);
    });

    test('remember where a lamp was pushed and whether it was broken when its chunk streams back', () => {
        startSession(GameMode.AMBIENT);
        const lamp = firstOf(EntityKind.LAMP)!;
        lamp.pos.x += 17;
        const x = lamp.pos.x, y = lamp.pos.y;
        lamp.components.lamp!.break();
        walkAwayAndBack();
        const reloaded = activeAt(EntityKind.LAMP, x, y);
        expect(reloaded).notNull();
        expect(reloaded!.components.lamp!.isBroken).equal(true);
    });

    test('remember which wall lights were shot out when their chunk streams back', () => {
        startSession(GameMode.AMBIENT);
        const wallLight = firstOf(EntityKind.WALL_LIGHT)!;
        const x = wallLight.pos.x, y = wallLight.pos.y;
        wallLight.components.health!.take(30);
        expect(wallLight.components.lamp!.isBroken).equal(true);
        walkAwayAndBack();
        const reloaded = activeAt(EntityKind.WALL_LIGHT, x, y);
        expect(reloaded).notNull();
        expect(reloaded!.components.lamp!.isBroken).equal(true);
    });
});
