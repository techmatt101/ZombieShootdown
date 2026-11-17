import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { CHUNK_SIZE } from '../world/constants';
import { slotAt } from '../world/chunks';
import { AI, KIND_DEAD_ZOMBIE, KIND_DOOR, KIND_LAMP, KIND_WALL_LIGHT, KIND_ZOMBIE, alive, entityBound, flushRemovals, isOn, kind, posX, posY, spawnKey } from '../entities/store';
import { doorOpen, health, lampBroken, cropX } from '../entities/components';
import { takeDamage } from '../systems/damage';
import { toggleDoor } from '../systems/doors';
import { breakLamp } from '../systems/lights';
import { rememberDoor } from './spawners';
import { EVENT_CHUNK_LOADED, EVENT_GAME_OVER, EVENT_WAVE_STARTED, INTS_PER_EVENT, clearEvents, events, pendingEventCount } from './events';
import { isInCurrentOrUpcomingView } from './camera';
import { MODE_AMBIENT, MODE_WAVES, game } from './state';
import { spawnPlayerRig, startSession, stepSession } from './session';
import { loadAllAround, streamWorld } from './world';
import { deadBodyCount, placeDeadBody } from './deadBodies';
import { aliveSpawnCount } from './ambient';
import { SCREEN_CENTRE_X, SCREEN_CENTRE_Y } from '../testing/level';

const SEED: i32 = 1234;

function countOf(entityKind: u8): i32 {
    let count = 0;
    for (let id = 0; id < entityBound(); id++) {
        if (alive[id] && kind[id] == entityKind) count++;
    }
    return count;
}

function firstOf(entityKind: u8): i32 {
    for (let id = 0; id < entityBound(); id++) {
        if (alive[id] && kind[id] == entityKind) return id;
    }
    return -1;
}

function eventSeen(type: i32): bool {
    for (let i = 0; i < pendingEventCount(); i++) {
        if (events[i * INTS_PER_EVENT] == type) return true;
    }
    return false;
}

function killAllZombies(): void {
    const zombies: i32[] = [];
    for (let id = 0; id < entityBound(); id++) {
        if (alive[id] && kind[id] == KIND_ZOMBIE && isOn(id, AI)) zombies.push(id);
    }
    for (let i = 0; i < zombies.length; i++) takeDamage(zombies[i], 1000);
    flushRemovals();
}

function walkAwayAndBack(): void {
    const startX = posX[game.player], startY = posY[game.player];
    walkPlayerTo(CHUNK_SIZE * 40, startY);
    walkPlayerTo(startX, startY);
}

function aliveZombieKeys(): Set<u64> {
    const keys = new Set<u64>();
    for (let id = 0; id < entityBound(); id++) {
        if (alive[id] && kind[id] == KIND_ZOMBIE) keys.add(spawnKey[id]);
    }
    return keys;
}

function hasZombieWithKey(key: u64): bool {
    for (let id = 0; id < entityBound(); id++) {
        if (alive[id] && kind[id] == KIND_ZOMBIE && spawnKey[id] == key) return true;
    }
    return false;
}

const STRIDE: f64 = CHUNK_SIZE / 2;

function walkPlayerTo(x: f64, y: f64): void {
    let atX = posX[game.player], atY = posY[game.player];
    while (atX != x || atY != y) {
        atX = Math.abs(x - atX) <= STRIDE ? x : atX + (x > atX ? STRIDE : -STRIDE);
        atY = Math.abs(y - atY) <= STRIDE ? y : atY + (y > atY ? STRIDE : -STRIDE);
        posX[game.player] = atX;
        posY[game.player] = atY;
        streamWorld(atX, atY, SCREEN_CENTRE_X, SCREEN_CENTRE_Y, 1000);
    }
}

describe('session', () => {
    test('starts the player on open floor with the world loaded around them and tells the shell', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        expect(slotAt(0, 0)).greaterThanOrEqual(0);
        expect(eventSeen(EVENT_CHUNK_LOADED)).equal(true);
        expect(posX[game.player]).greaterThan(0);
        expect(posX[game.player]).lessThan(CHUNK_SIZE);
    });

    test('runs whole frames without the player dying straight away', () => {
        startSession(SEED, MODE_WAVES, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        for (let i = 0; i < 300; i++) stepSession(0.166);
        expect(game.isOver).equal(false);
    });

    test('ends the game once when the player dies', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        clearEvents();
        takeDamage(game.player, 1000);
        takeDamage(game.player, 1000);
        expect(game.isOver).equal(true);
        let overs = 0;
        for (let i = 0; i < pendingEventCount(); i++) {
            if (events[i * INTS_PER_EVENT] == EVENT_GAME_OVER) overs++;
        }
        expect(overs).equal(1);
    });
});

describe('wave mode', () => {
    test('starts wave one with zombies off screen, on open floor', () => {
        startSession(SEED, MODE_WAVES, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        expect(game.wave).equal(1);
        expect(countOf(KIND_ZOMBIE)).equal(4);
        expect(eventSeen(EVENT_WAVE_STARTED)).equal(true);
        for (let id = 0; id < entityBound(); id++) {
            if (alive[id] && kind[id] == KIND_ZOMBIE) {
                expect(isInCurrentOrUpcomingView(posX[id], posY[id], 64)).equal(false);
            }
        }
    });

    test('scores kills and starts a bigger wave once every zombie is dead', () => {
        startSession(SEED, MODE_WAVES, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        killAllZombies();
        expect(game.score).equal(4 * 10 + 100);
        expect(game.wave).equal(2);
        expect(countOf(KIND_ZOMBIE)).equal(6);
        expect(countOf(KIND_DEAD_ZOMBIE)).equal(4);
    });

    test('moves zombies out of a chunk that unloads, back near the player', () => {
        startSession(SEED, MODE_WAVES, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const zombie = firstOf(KIND_ZOMBIE);
        posX[zombie] = CHUNK_SIZE * 2.5;
        posY[zombie] = CHUNK_SIZE * 0.5;
        walkPlayerTo(-CHUNK_SIZE * 4, CHUNK_SIZE / 2);
        expect(alive[zombie]).equal(true);
        expect(posX[zombie]).lessThan(CHUNK_SIZE);
    });
});

describe('ambient mode', () => {
    test('fills every loaded chunk with its zombies', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        expect(countOf(KIND_ZOMBIE)).greaterThan(10);
        expect(aliveSpawnCount()).equal(countOf(KIND_ZOMBIE));
    });

    test('removes zombies as chunks unload and brings them back when they reload', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const before = aliveZombieKeys().values();
        walkPlayerTo(CHUNK_SIZE * 40, posY[game.player]);
        for (let i = 0; i < before.length; i++) {
            expect(hasZombieWithKey(before[i])).equal(false);
        }
        walkPlayerTo(CHUNK_SIZE / 2, CHUNK_SIZE / 2);
        for (let i = 0; i < before.length; i++) {
            expect(hasZombieWithKey(before[i])).equal(true);
        }
    });

    test('keeps killed zombies dead when their chunk comes back, and scores the kill', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const victim = firstOf(KIND_ZOMBIE);
        const key = spawnKey[victim];
        takeDamage(victim, 1000);
        flushRemovals();
        expect(game.score).equal(10);
        walkAwayAndBack();
        expect(hasZombieWithKey(key)).equal(false);
        expect(countOf(KIND_ZOMBIE)).greaterThan(0);
    });
});

describe('dead bodies', () => {
    test('places bodies where zombies fell and recycles the oldest beyond its cap', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        for (let i = 0; i < 70; i++) placeDeadBody(<f64>i, 0, 0);
        expect(deadBodyCount()).equal(64);
        expect(countOf(KIND_DEAD_ZOMBIE)).equal(64);
        const first = firstOf(KIND_DEAD_ZOMBIE);
        expect(posX[first]).equal(64);
        expect(cropX[first]).equal(1);
    });
});

describe('spawners', () => {
    test('remember which doors were left open when a chunk is reloaded', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const door = firstOf(KIND_DOOR);
        const doorX = posX[door], doorY = posY[door];
        toggleDoor(door, game.player);
        rememberDoor(door);
        walkAwayAndBack();
        let reopened = false;
        for (let id = 0; id < entityBound(); id++) {
            if (alive[id] && kind[id] == KIND_DOOR && posX[id] == doorX && posY[id] == doorY) reopened = doorOpen[id];
        }
        expect(reopened).equal(true);
    });

    test('remember where a lamp was pushed and whether it was broken when its chunk streams back', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const lamp = firstOf(KIND_LAMP);
        posX[lamp] += 17;
        const x = posX[lamp], y = posY[lamp];
        breakLamp(lamp);
        walkAwayAndBack();
        let found = false;
        for (let id = 0; id < entityBound(); id++) {
            if (alive[id] && kind[id] == KIND_LAMP && posX[id] == x && posY[id] == y) found = lampBroken[id];
        }
        expect(found).equal(true);
    });

    test('remember which wall lights were shot out when their chunk streams back', () => {
        startSession(SEED, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const wallLight = firstOf(KIND_WALL_LIGHT);
        const x = posX[wallLight], y = posY[wallLight];
        takeDamage(wallLight, 30);
        expect(lampBroken[wallLight]).equal(true);
        walkAwayAndBack();
        let found = false;
        for (let id = 0; id < entityBound(); id++) {
            if (alive[id] && kind[id] == KIND_WALL_LIGHT && posX[id] == x && posY[id] == y) found = lampBroken[id];
        }
        expect(found).equal(true);
    });
});
