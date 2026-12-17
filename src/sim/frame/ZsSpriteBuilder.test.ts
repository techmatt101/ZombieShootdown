import { describe, expect, it } from 'vitest';
import type { Entity } from 'apparatus/sim/core/Entity';
import { DrawOrderSystem } from 'apparatus/sim/core/systems/DrawOrderSystem';
import { InputState } from 'apparatus/sim/input/InputState';
import { Random } from 'apparatus/contract/math/random';
import { FLOATS_PER_ZS_SPRITE, ZsShade, ZsSpriteAt, ZsSpriteKind } from '../../contract/frame/zsFrameLayout';
import type { ZsSpriteRecord } from '../../contract/frame/ZsSpriteRecord';
import { ZsMode } from '../../contract/game/ZsMode';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS } from '../../contract/input/ZsAction';
import { LAST_TEXTURE, NO_SPRITE, PlayerFrame, ZsTexture, spriteOf, textureOfSprite } from '../../contract/sprites/zsSprites';
import { fitLamp, spawnLamp } from '../entities/lamps';
import { spawnPlayer } from '../entities/player';
import { spawnBullet } from '../entities/weapons';
import { spawnDeadZombie, spawnZombie } from '../entities/zombies';
import { chunksFromRows, levelOn, openRoom } from '../testing/zsFixtures';
import type { LevelFixture } from '../testing/zsFixtures';
import { ZsGame } from '../ZsGame';
import { ZsSpriteBuilder } from './ZsSpriteBuilder';

const SEED = 1234;
const PLAYER_DRAWN_WIDTH = 78;
const PLAYER_DRAWN_HEIGHT = 47;
const PLAYER_BODY_HALF = 24;

class RoomScene {
    readonly world : LevelFixture = levelOn(chunksFromRows(openRoom(40)));
    readonly drawOrder : DrawOrderSystem = new DrawOrderSystem(true);
    readonly random : Random = new Random(7);
    readonly builder : ZsSpriteBuilder = new ZsSpriteBuilder();
    readonly player : Entity;

    constructor(x : number, y : number) {
        this.world.systems.schedule(this.drawOrder);
        const player = spawnPlayer(new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS));
        player.pos.set(x, y);
        this.player = player;
        this.world.level.addEntity(player);
        this.world.camera.setTarget(player.pos);
        this.world.camera.jumpToTarget();
    }

    add(entity : Entity, x : number, y : number) : Entity {
        entity.pos.set(x, y);
        this.world.level.addEntity(entity);
        return entity;
    }

    addZombie(x : number, y : number) : Entity {
        return this.add(spawnZombie(this.player, this.world.tileMap, this.random), x, y);
    }

    addLamp(x : number, y : number) : Entity {
        const lamp = this.add(spawnLamp(), x, y);
        fitLamp(lamp, x, y, 0, false);
        return lamp;
    }

    build() : ZsSpriteRecord {
        return this.builder.build(this.drawOrder.entities, this.world.camera);
    }
}

function field(record : ZsSpriteRecord, sprite : number, at : ZsSpriteAt) : number {
    return record.numbers[sprite * FLOATS_PER_ZS_SPRITE + at];
}

function texturesInOrder(record : ZsSpriteRecord) : number[] {
    const textures : number[] = [];
    for (let i = 0; i < record.count; i++) textures.push(textureOfSprite(field(record, i, ZsSpriteAt.SPRITE)));
    return textures;
}

function firstWithTexture(record : ZsSpriteRecord, texture : number) : number {
    for (let i = 0; i < record.count; i++) {
        if (field(record, i, ZsSpriteAt.SPRITE) !== NO_SPRITE && textureOfSprite(field(record, i, ZsSpriteAt.SPRITE)) === texture) return i;
    }
    return -1;
}

function firstUndrawn(record : ZsSpriteRecord) : number {
    for (let i = 0; i < record.count; i++) {
        if (field(record, i, ZsSpriteAt.SPRITE) === NO_SPRITE) return i;
    }
    return -1;
}

describe('ZsSpriteBuilder', () => {
    it('writes each sprite as placement, drawn rect, alpha and sprite reference, shaded as painted', () => {
        const scene = new RoomScene(600, 300);
        scene.player.pos.direction = 0.5;
        const record = scene.build();
        const player = firstWithTexture(record, ZsTexture.PLAYER);
        expect(player).toBeGreaterThanOrEqual(0);
        expect(field(record, player, ZsSpriteAt.X)).toBe(600);
        expect(field(record, player, ZsSpriteAt.Y)).toBe(300);
        expect(field(record, player, ZsSpriteAt.ROTATION)).toBe(Math.fround(0.5));
        expect(field(record, player, ZsSpriteAt.LEFT)).toBe(-PLAYER_BODY_HALF);
        expect(field(record, player, ZsSpriteAt.TOP)).toBe(-PLAYER_BODY_HALF);
        expect(field(record, player, ZsSpriteAt.WIDTH)).toBe(PLAYER_DRAWN_WIDTH);
        expect(field(record, player, ZsSpriteAt.HEIGHT)).toBe(PLAYER_DRAWN_HEIGHT);
        expect(field(record, player, ZsSpriteAt.SPRITE)).toBe(spriteOf(ZsTexture.PLAYER, PlayerFrame.IDLE));
        expect(field(record, player, ZsSpriteAt.ALPHA)).toBe(1);
        expect(field(record, player, ZsSpriteAt.SHADE)).toBe(ZsShade.AS_PAINTED);
        expect(field(record, player, ZsSpriteAt.KIND)).toBe(ZsSpriteKind.SCENE);
    });

    it('draws things with no sprite as black boxes with their opacity', () => {
        const scene = new RoomScene(600, 300);
        scene.add(spawnBullet(), 620, 300);
        const record = scene.build();
        const bullet = firstUndrawn(record);
        expect(bullet).toBeGreaterThanOrEqual(0);
        expect(field(record, bullet, ZsSpriteAt.SHADE)).toBe(ZsShade.BLACK);
        expect(field(record, bullet, ZsSpriteAt.ALPHA)).toBe(1);
    });

    it('writes sprites in z order with dead bodies under zombies under the player, zombies side by side and drawn in sight only', () => {
        const scene = new RoomScene(600, 300);
        scene.addZombie(700, 300);
        scene.addZombie(750, 300);
        scene.add(spawnDeadZombie(), 650, 300);
        const record = scene.build();
        const dead = firstWithTexture(record, ZsTexture.ZOMBIE_DEATH), zombies = firstWithTexture(record, ZsTexture.ZOMBIE), player = firstWithTexture(record, ZsTexture.PLAYER);
        expect(dead).toBeGreaterThanOrEqual(0);
        expect(dead).toBeLessThan(zombies);
        expect(zombies).toBeLessThan(player);
        expect(texturesInOrder(record).slice(zombies, zombies + 2)).toEqual([ZsTexture.ZOMBIE, ZsTexture.ZOMBIE]);
        expect(field(record, zombies, ZsSpriteAt.KIND)).toBe(ZsSpriteKind.SCENE_IN_SIGHT);
        expect(field(record, zombies + 1, ZsSpriteAt.KIND)).toBe(ZsSpriteKind.SCENE_IN_SIGHT);
    });

    it('adds glowing eyes after everything else, only shown where the zombie is in sight', () => {
        const scene = new RoomScene(600, 300);
        scene.addZombie(700, 300);
        const record = scene.build();
        const eyes = firstWithTexture(record, ZsTexture.ZOMBIE_EYES);
        expect(eyes).toBe(record.count - 1);
        expect(field(record, eyes, ZsSpriteAt.KIND)).toBe(ZsSpriteKind.ADDITIVE_IN_SIGHT);
    });

    it('culls sprites outside the camera view and hides switched-off sprites', () => {
        const scene = new RoomScene(600, 300);
        const visible = scene.build().count;
        scene.addZombie(5000, 300);
        const lamp = scene.addLamp(650, 300);
        lamp.components.material!.active = false;
        expect(scene.build().count).toBe(visible);
    });

    it('writes only the entities\' own sprites: chunk floors are drawn by the client from its chunk events', () => {
        const game = new ZsGame(SEED, ZsMode.AMBIENT, 600, 300);
        const record = new ZsSpriteBuilder().build(game.drawOrder.entities, game.camera);
        expect(record.count).toBeGreaterThan(0);
        for (let i = 0; i < record.count; i++) {
            const sprite = field(record, i, ZsSpriteAt.SPRITE);
            if (sprite === NO_SPRITE) continue;
            expect(textureOfSprite(sprite)).toBeGreaterThanOrEqual(0);
            expect(textureOfSprite(sprite)).toBeLessThanOrEqual(LAST_TEXTURE);
        }
    });
});
