import { describe, expect, it } from 'vitest';
import { NO_ENTITY, ZsGame } from './ZsGame';
import { DebugShapeAt, DebugShapeKind, DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import { ZsMode } from '../contract/game/ZsMode';
import { ZsInputFrame } from '../contract/input/ZsInputFrame';
import { ZsAction } from '../contract/input/ZsAction';
import { slotsOf } from './ZsSlots';
import { ZsKind } from './entities/zsEntity';
import type { Entity } from 'apparatus/sim/core/Entity';
import { Point } from 'apparatus/sim/geometry/Point';
import { CHUNK_SIZE, TILE_SIZE } from 'apparatus/contract/world/constants';
import { CHUNK_EVENT_STRIDE, ChunkEvent } from 'apparatus/contract/world/chunkEvents';
import { NUMBERS_PER_EVENT, ZsEvent } from '../contract/game/ZsEvents';
import { ZsTexture, spriteOf } from '../contract/sprites/zsSprites';
import { AmbientLogic } from './logic/AmbientLogic';
import { DeadBodies } from './logic/DeadBodies';

const SEED = 1234;
const DT = 1 / 6;

function countOf(game : ZsGame, kind : ZsKind) : number {
    let count = 0;
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === kind && entities[i].active) count++;
    }
    return count;
}

describe('ZsGame', () => {
    it('starts a wave of zombies around a player standing on open floor', () => {
        const game = new ZsGame(SEED, ZsMode.WAVES, 600, 325);
        expect(game.logic.wave).toBe(1);
        expect(countOf(game, ZsKind.ZOMBIE)).toBe(4);
        expect(game.tileMap.isSolidAt(game.player.pos.x, game.player.pos.y)).toBe(false);
        expect(game.chunks.chunks().length).toBeGreaterThan(0);
    });

    it('walks and fires as told', () => {
        const game = new ZsGame(SEED, ZsMode.WAVES, 600, 325);
        const input = new ZsInputFrame();
        input.stickX = 1;
        input.aimX = 100;
        input.hold(ZsAction.FIRE, true);
        const startX = game.player.pos.x;
        for (let i = 0; i < 30; i++) {
            game.takeInput(input);
            game.update(DT);
        }
        expect(game.player.pos.x).not.toBe(startX);
        expect(countOf(game, ZsKind.BULLET)).toBeGreaterThan(0);
        expect(slotsOf(game.player).health!.value).toBeGreaterThan(0);
    });

    it('sets out spawns of each chunk in ambient mode', () => {
        const game = new ZsGame(SEED, ZsMode.AMBIENT, 600, 325);
        expect(countOf(game, ZsKind.ZOMBIE)).toBeGreaterThan(0);
        expect(countOf(game, ZsKind.LAMP) + countOf(game, ZsKind.WALL_LIGHT)).toBeGreaterThan(0);
    });
});

const SCREEN_CENTRE_X = 600;
const SCREEN_CENTRE_Y = 300;
const STRIDE = CHUNK_SIZE / 2;
const MOST_SETTLING_UPDATES = 64;
const OLD_ENGINE_DT = 0.166;
const FALLING_BODY = spriteOf(ZsTexture.ZOMBIE_DEATH, 0);

function startSession(mode : ZsMode) : ZsGame {
    return new ZsGame(SEED, mode, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
}

function ambient(game : ZsGame) : AmbientLogic {
    return game.logic as AmbientLogic;
}

function isDoor(entity : Entity) : boolean {
    return entity.components.door !== null;
}

function firstOf(game : ZsGame, kind : ZsKind) : Entity | null {
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].active && entities[i].kind === kind) return entities[i];
    }
    return null;
}

function firstDoor(game : ZsGame) : Entity | null {
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].active && isDoor(entities[i])) return entities[i];
    }
    return null;
}

function activeAt(game : ZsGame, kind : ZsKind, x : number, y : number) : Entity | null {
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.active && entity.kind === kind && entity.pos.x === x && entity.pos.y === y) return entity;
    }
    return null;
}

function doorAt(game : ZsGame, x : number, y : number) : Entity | null {
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.active && isDoor(entity) && entity.pos.x === x && entity.pos.y === y) return entity;
    }
    return null;
}

function eventsSeen(game : ZsGame, type : ZsEvent) : number {
    const events = game.events;
    let seen = 0;
    for (let i = 0; i < events.count; i++) {
        if (events.numbers[i * NUMBERS_PER_EVENT] === type) seen++;
    }
    return seen;
}

function chunkLoadsTold(game : ZsGame) : number {
    const entries = game.chunks.events.entries;
    let seen = 0;
    for (let i = 0; i < entries.length; i += CHUNK_EVENT_STRIDE) {
        if (entries[i] === ChunkEvent.LOADED) seen++;
    }
    return seen;
}

function killAllZombies(game : ZsGame) : void {
    const zombies : Entity[] = [];
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].active && entities[i].kind === ZsKind.ZOMBIE) zombies.push(entities[i]);
    }
    for (let i = 0; i < zombies.length; i++) slotsOf(zombies[i]).health!.take(1000);
}

function streamAroundPlayer(game : ZsGame) : void {
    game.chunks.update(game.player.pos, game.camera.halfView.x, game.camera.halfView.y);
}

function settleStreaming(game : ZsGame) : void {
    for (let i = 0; i < MOST_SETTLING_UPDATES; i++) {
        const version = game.chunks.version;
        streamAroundPlayer(game);
        if (game.chunks.version === version) return;
    }
}

function walkPlayerTo(game : ZsGame, x : number, y : number) : void {
    const pos = game.player.pos;
    let atX = pos.x, atY = pos.y;
    while (atX !== x || atY !== y) {
        atX = Math.abs(x - atX) <= STRIDE ? x : atX + (x > atX ? STRIDE : -STRIDE);
        atY = Math.abs(y - atY) <= STRIDE ? y : atY + (y > atY ? STRIDE : -STRIDE);
        pos.set(atX, atY);
        streamAroundPlayer(game);
    }
    settleStreaming(game);
}

function walkAwayAndBack(game : ZsGame) : void {
    const pos = game.player.pos;
    const startX = pos.x, startY = pos.y;
    walkPlayerTo(game, CHUNK_SIZE * 40, startY);
    walkPlayerTo(game, startX, startY);
}

function aliveZombieKeys(game : ZsGame) : number[] {
    const keys : number[] = [];
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.active && entity.kind === ZsKind.ZOMBIE) keys.push(ambient(game).spawnKeyOfZombie(entity));
    }
    return keys;
}

function hasZombieWithKey(game : ZsGame, key : number) : boolean {
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.active && entity.kind === ZsKind.ZOMBIE && ambient(game).spawnKeyOfZombie(entity) === key) return true;
    }
    return false;
}

function isSolidUnder(game : ZsGame, x : number, y : number) : boolean {
    return game.tileMap.isSolidTile(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
}

describe('session', () => {
    it('starts the player on open floor with the world loaded around them and tells the shell', () => {
        const game = startSession(ZsMode.AMBIENT);
        expect(game.chunks.chunkAt(0, 0)).not.toBeNull();
        expect(chunkLoadsTold(game)).toBeGreaterThan(0);
        const player = game.player.pos;
        expect(player.x).toBeGreaterThan(0);
        expect(player.x).toBeLessThan(CHUNK_SIZE);
        expect(isSolidUnder(game, player.x, player.y)).toBe(false);
    });

    it('runs whole frames without the player dying straight away', () => {
        const game = startSession(ZsMode.WAVES);
        for (let i = 0; i < 300; i++) game.update(OLD_ENGINE_DT);
        expect(game.isOver).toBe(false);
    });

    it('ends the game once when the player dies', () => {
        const game = startSession(ZsMode.AMBIENT);
        game.events.clear();
        slotsOf(game.player).health!.take(1000);
        slotsOf(game.player).health!.take(1000);
        expect(game.isOver).toBe(true);
        expect(eventsSeen(game, ZsEvent.GAME_OVER)).toBe(1);
    });
});

describe('wave mode', () => {
    it('starts wave one with zombies off screen, on open floor', () => {
        const game = startSession(ZsMode.WAVES);
        expect(game.logic.wave).toBe(1);
        expect(countOf(game, ZsKind.ZOMBIE)).toBe(4);
        expect(eventsSeen(game, ZsEvent.WAVE_STARTED)).toBe(1);
        const entities = game.entities();
        for (let i = 0; i < entities.length; i++) {
            const entity = entities[i];
            if (!entity.active || entity.kind !== ZsKind.ZOMBIE) continue;
            expect(game.camera.isInCurrentOrUpcomingView(entity.pos, 64)).toBe(false);
            expect(isSolidUnder(game, entity.pos.x, entity.pos.y)).toBe(false);
        }
    });

    it('scores kills and starts a bigger wave once every zombie is dead', () => {
        const game = startSession(ZsMode.WAVES);
        killAllZombies(game);
        expect(game.logic.score).toBe(4 * 10 + 100);
        expect(game.logic.wave).toBe(2);
        expect(countOf(game, ZsKind.ZOMBIE)).toBe(6);
        expect(countOf(game, ZsKind.DEAD_ZOMBIE)).toBe(4);
    });

    it('moves zombies out of a chunk that unloads, back near the player', () => {
        const game = startSession(ZsMode.WAVES);
        const zombie = firstOf(game, ZsKind.ZOMBIE)!;
        zombie.pos.set(CHUNK_SIZE * 2.5, CHUNK_SIZE * 0.5);
        walkPlayerTo(game, -CHUNK_SIZE * 4, CHUNK_SIZE / 2);
        expect(zombie.active).toBe(true);
        expect(zombie.pos.x).toBeLessThan(CHUNK_SIZE);
    });
});

describe('ambient mode', () => {
    it('fills every loaded chunk with its zombies', () => {
        const game = startSession(ZsMode.AMBIENT);
        expect(countOf(game, ZsKind.ZOMBIE)).toBeGreaterThan(10);
        expect(ambient(game).aliveCount).toBe(countOf(game, ZsKind.ZOMBIE));
    });

    it('removes zombies as chunks unload and brings them back when they reload', () => {
        const game = startSession(ZsMode.AMBIENT);
        const before = aliveZombieKeys(game);
        expect(before.length).toBeGreaterThan(0);
        walkPlayerTo(game, CHUNK_SIZE * 40, game.player.pos.y);
        for (let i = 0; i < before.length; i++) {
            expect(hasZombieWithKey(game, before[i])).toBe(false);
        }
        walkPlayerTo(game, CHUNK_SIZE / 2, CHUNK_SIZE / 2);
        for (let i = 0; i < before.length; i++) {
            expect(hasZombieWithKey(game, before[i])).toBe(true);
        }
    });

    it('keeps killed zombies dead when their chunk comes back, and scores the kill', () => {
        const game = startSession(ZsMode.AMBIENT);
        const victim = firstOf(game, ZsKind.ZOMBIE)!;
        const key = ambient(game).spawnKeyOfZombie(victim);
        slotsOf(victim).health!.take(1000);
        expect(game.logic.score).toBe(10);
        walkAwayAndBack(game);
        expect(hasZombieWithKey(game, key)).toBe(false);
        expect(countOf(game, ZsKind.ZOMBIE)).toBeGreaterThan(0);
    });
});

describe('dead bodies', () => {
    it('places bodies where zombies fell and recycles the oldest beyond its cap', () => {
        const game = startSession(ZsMode.AMBIENT);
        const bodies = new DeadBodies(game.level);
        for (let i = 0; i < 70; i++) bodies.place(new Point(i, 0, 0));
        expect(bodies.count).toBe(64);
        expect(countOf(game, ZsKind.DEAD_ZOMBIE)).toBe(64);
        const first = firstOf(game, ZsKind.DEAD_ZOMBIE)!;
        expect(first.pos.x).toBe(64);
        expect(first.components.material!.sprite).toBe(FALLING_BODY);
    });
});

describe('spawners', () => {
    it('remember which doors were left open when a chunk is reloaded', () => {
        const game = startSession(ZsMode.AMBIENT);
        const door = firstDoor(game)!;
        const doorX = door.pos.x, doorY = door.pos.y;
        door.components.door!.toggle(game.player);
        expect(door.components.door!.isOpen).toBe(true);
        walkAwayAndBack(game);
        const reloaded = doorAt(game, doorX, doorY);
        expect(reloaded).not.toBeNull();
        expect(reloaded!.components.door!.isOpen).toBe(true);
    });

    it('remember where a lamp was pushed and whether it was broken when its chunk streams back', () => {
        const game = startSession(ZsMode.AMBIENT);
        const lamp = firstOf(game, ZsKind.LAMP)!;
        lamp.pos.x += 17;
        const x = lamp.pos.x, y = lamp.pos.y;
        slotsOf(lamp).lamp!.break();
        walkAwayAndBack(game);
        const reloaded = activeAt(game, ZsKind.LAMP, x, y);
        expect(reloaded).not.toBeNull();
        expect(slotsOf(reloaded!).lamp!.isBroken).toBe(true);
    });

    it('remember which wall lights were shot out when their chunk streams back', () => {
        const game = startSession(ZsMode.AMBIENT);
        const wallLight = firstOf(game, ZsKind.WALL_LIGHT)!;
        const x = wallLight.pos.x, y = wallLight.pos.y;
        slotsOf(wallLight).health!.take(30);
        expect(slotsOf(wallLight).lamp!.isBroken).toBe(true);
        walkAwayAndBack(game);
        const reloaded = activeAt(game, ZsKind.WALL_LIGHT, x, y);
        expect(reloaded).not.toBeNull();
        expect(slotsOf(reloaded!).lamp!.isBroken).toBe(true);
    });
});

function kindsDrawn(debug : DebugShapeList) : Set<number> {
    const kinds = new Set<number>();
    for (let i = 0; i < debug.count; i++) kinds.add(debug.numberAt(i, DebugShapeAt.KIND));
    return kinds;
}

describe('the debug view', () => {
    it('draws every round body, each zombie\'s view cone and each light\'s rays, then the camera as a black dot', () => {
        const game = new ZsGame(SEED, ZsMode.WAVES, 600, 325);
        for (let i = 0; i < 3; i++) game.update(DT);
        const debug = new DebugShapeList();
        game.drawDebug(debug);
        const kinds = kindsDrawn(debug);
        expect([...kinds].sort()).toEqual([DebugShapeKind.CIRCLE, DebugShapeKind.CONE, DebugShapeKind.LINE, DebugShapeKind.MARKER, DebugShapeKind.DOT].sort());
        const last = debug.count - 1;
        expect([debug.numberAt(last, DebugShapeAt.KIND), debug.numberAt(last, DebugShapeAt.COLOUR), debug.numberAt(last, DebugShapeAt.A), debug.numberAt(last, DebugShapeAt.B)])
            .toEqual([DebugShapeKind.DOT, 0, game.camera.pos.x, game.camera.pos.y]);
        const count = debug.count;
        game.drawDebug(debug);
        expect(debug.count).toBe(count);
    });

    it('finds the entity under a point and says its kind', () => {
        const game = new ZsGame(SEED, ZsMode.WAVES, 600, 325);
        const player = game.player;
        const found = game.entityAt(player.pos.x, player.pos.y);
        expect(found).not.toBe(NO_ENTITY);
        expect(game.entityKind(found)).not.toBe(ZsKind.NONE);
        expect(game.entityAt(-1e6, -1e6)).toBe(NO_ENTITY);
        expect(game.entityKind(-5)).toBe(ZsKind.NONE);
    });

    it('moves the player, walks it through walls and hands its controls to another entity on request', () => {
        const game = new ZsGame(SEED, ZsMode.WAVES, 600, 325);
        game.movePlayerTo(100, 200);
        expect([game.player.pos.x, game.player.pos.y]).toEqual([100, 200]);
        game.setNoClip(true);
        expect(game.player.components.collision!.active).toBe(false);
        game.setNoClip(false);
        expect(game.player.components.collision!.active).toBe(true);
        let zombie : Entity | null = null;
        const entities = game.entities();
        for (let i = 0; i < entities.length && zombie === null; i++) {
            if (entities[i].kind === ZsKind.ZOMBIE && entities[i].active) zombie = entities[i];
        }
        game.takeControl(zombie!.id);
        expect(zombie!.components.ai!.active).toBe(false);
    });
});
