import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { FLOATS_PER_LIGHT, FLOATS_PER_SPRITE, FrameBuilder, INTS_PER_RUN, SpriteKind } from './FrameBuilder';
import { TEXTURE_PLAYER, TEXTURE_ZOMBIE, TEXTURE_ZOMBIE_DEATH, TEXTURE_ZOMBIE_EYES, chunkTexture, registerTexture } from './textures';
import { Entity } from '../Entity';
import { spawnDeadZombie, spawnZombie } from '../factories/EnemyFactory';
import { fitLamp, spawnLamp } from '../factories/LampFactory';
import { spawnPlayer, spawnTorch } from '../factories/PlayerFactory';
import { spawnBullet } from '../factories/WeaponFactory';
import { Level } from '../level/Level';
import { LightingSystem } from '../systems/LightingSystem';
import { LogicSystem } from '../systems/LogicSystem';
import { Systems } from '../systems/System';
import { Game, GameMode } from '../../game/Game';
import { Scene } from '../../game/Scene';
import { EngineEvent, INTS_PER_EVENT } from '../../game/EngineEvents';
import { buildFrame as buildEngineFrame, chunkBitmapReady, eventCount, eventsPointer, init, runCount, runsPointer } from '../../engine';
import { Vector } from '../../lib/geometry/Vector';
import { NO_TEXTURE } from '../../lib/Texture';
import { LightField } from '../../lighting/LightField';
import { MapMemory } from '../../lighting/MapMemory';
import { chunksFromRows, openRoom } from '../../testing/worldFixtures';
import { CHUNK_SIZE } from '../../world/constants';
import { Random } from '../../world/random';
import { TileMap } from '../../world/TileMap';

const SCREEN_CENTRE_X: f64 = 600;
const SCREEN_CENTRE_Y: f64 = 300;
const SEED: i32 = 1234;

class RoomScene extends Scene {
    systems: Systems = new Systems();
    logicSystem: LogicSystem = new LogicSystem();
    lightingSystem!: LightingSystem;
    level!: Level;
    lightField!: LightField;
    random: Random = new Random(7);
    player!: Entity;

    constructor() {
        super(SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const chunks = chunksFromRows(openRoom(40));
        this.chunks = chunks;
        const memory = new MapMemory(chunks);
        this.memory = memory;
        const lightField = new LightField(new TileMap(chunks), memory);
        this.lightField = lightField;
        this.lighting = lightField;
        this.lightingSystem = new LightingSystem(lightField, this.camera);
        this.systems.schedule(this.logicSystem);
        this.systems.schedule(this.lightingSystem);
        this.systems.schedule(this.renderSystem);
        this.level = new Level(this.systems);
    }

    entities(): Entity[] {
        return this.level.getEntities();
    }

    add(entity: Entity, x: f64, y: f64): Entity {
        entity.pos.set(x, y);
        this.level.addEntity(entity);
        return entity;
    }

    flickerLights(dt: f64): void {
        this.logicSystem.update(dt);
    }

    gatherLights(): void {
        this.lightingSystem.update(0);
    }

    refreshLitAreas(): void {
        this.lightField.update(0);
    }

    update(dt: f64): void {
        this.systems.update(dt);
    }
}

let frame = new FrameBuilder();
let scene: RoomScene | null = null;

function playerAt(x: f64, y: f64): Entity {
    frame = new FrameBuilder();
    const room = new RoomScene();
    scene = room;
    registerTexture(TEXTURE_PLAYER, 30, 90, true);
    registerTexture(TEXTURE_ZOMBIE, 28, 40, true);
    const player = spawnPlayer(new Vector(x, y), room.input);
    room.player = player;
    room.level.addEntity(player);
    room.camera.setTarget(player.pos);
    room.camera.jumpToTarget();
    return player;
}

function room(): RoomScene {
    return scene!;
}

function buildFrame(): void {
    frame.build(room());
}

function runIndexWithTexture(textureId: i32): i32 {
    for (let i = 0; i < frame.runCount; i++) {
        if (frame.runs[i * INTS_PER_RUN] === textureId) return i;
    }
    return -1;
}

function engineRun(run: i32, field: i32): i32 {
    return load<i32>(runsPointer() + (<usize>(run * INTS_PER_RUN + field) << 2));
}

function engineRunIndexWithTexture(textureId: i32): i32 {
    for (let i = 0; i < runCount(); i++) {
        if (engineRun(i, 0) === textureId) return i;
    }
    return -1;
}

function engineSlotLoadedAt(cx: i32, cy: i32): i32 {
    const events = eventsPointer();
    for (let i = 0; i < eventCount(); i++) {
        const offset = events + (<usize>(i * INTS_PER_EVENT) << 2);
        if (load<i32>(offset) === EngineEvent.CHUNK_LOADED && load<i32>(offset, 8) === cx && load<i32>(offset, 12) === cy) return load<i32>(offset, 4);
    }
    return -1;
}

function addZombie(x: f64, y: f64): Entity {
    return room().add(spawnZombie(room().player, room().random), x, y);
}

function addLamp(x: f64, y: f64): Entity {
    const lamp = room().add(spawnLamp(), x, y);
    fitLamp(lamp, x, y, 0, false);
    return lamp;
}

describe('frame sprites', () => {
    test('writes each sprite as placement, rect, crop and tint, flagged when normal mapped', () => {
        const player = playerAt(600, 300);
        player.pos.direction = 0.5;
        buildFrame();
        const run = runIndexWithTexture(TEXTURE_PLAYER);
        expect(run).greaterThanOrEqual(0);
        const sprites = frame.sprites, runs = frame.runs;
        const offset = runs[run * INTS_PER_RUN + 3] * FLOATS_PER_SPRITE;
        expect(sprites[offset]).equal(600);
        expect(sprites[offset + 1]).equal(300);
        expect(sprites[offset + 2]).equal(<f32>0.5);
        expect(sprites[offset + 3]).equal(1);
        expect(sprites[offset + 4]).equal(-24);
        expect(sprites[offset + 6]).equal(78);
        expect(sprites[offset + 9]).closeTo(72.0 / 90.0, 1e-6);
        expect(sprites[offset + 11]).closeTo(1, 1e-6);
        expect(sprites[offset + 15]).equal(1);
        expect(runs[run * INTS_PER_RUN + 1]).equal(1);
        expect(runs[run * INTS_PER_RUN + 2]).equal(SpriteKind.SCENE);
    });

    test('draws untextured things as tinted black boxes with their opacity', () => {
        playerAt(600, 300);
        room().add(spawnBullet(), 620, 300);
        buildFrame();
        const run = runIndexWithTexture(NO_TEXTURE);
        expect(run).greaterThanOrEqual(0);
        const offset = frame.runs[run * INTS_PER_RUN + 3] * FLOATS_PER_SPRITE;
        expect(frame.sprites[offset + 12]).equal(0);
        expect(frame.sprites[offset + 15]).equal(1);
    });

    test('groups runs of the same texture and kind, in z order with dead bodies under zombies under the player', () => {
        playerAt(600, 300);
        addZombie(700, 300);
        addZombie(750, 300);
        room().add(spawnDeadZombie(), 650, 300);
        buildFrame();
        const dead = runIndexWithTexture(TEXTURE_ZOMBIE_DEATH), zombies = runIndexWithTexture(TEXTURE_ZOMBIE), player = runIndexWithTexture(TEXTURE_PLAYER);
        expect(dead).greaterThanOrEqual(0);
        expect(dead).lessThan(zombies);
        expect(zombies).lessThan(player);
        expect(frame.runs[zombies * INTS_PER_RUN + 4]).equal(2);
        expect(frame.runs[zombies * INTS_PER_RUN + 2]).equal(SpriteKind.SCENE_IN_SIGHT);
    });

    test('adds glowing eyes after everything else, only shown where the zombie is in sight', () => {
        playerAt(600, 300);
        addZombie(700, 300);
        buildFrame();
        const eyes = runIndexWithTexture(TEXTURE_ZOMBIE_EYES);
        expect(eyes).equal(frame.runCount - 1);
        expect(frame.runs[eyes * INTS_PER_RUN + 2]).equal(SpriteKind.ADDITIVE_IN_SIGHT);
    });

    test('culls sprites outside the camera view and hides switched-off sprites', () => {
        playerAt(600, 300);
        buildFrame();
        const visible = frame.spriteCount;
        addZombie(5000, 300);
        const lamp = addLamp(650, 300);
        lamp.components.material!.active = false;
        buildFrame();
        expect(frame.spriteCount).equal(visible);
    });

    test('draws only chunks whose bitmap has arrived, normal mapped when it has normals', () => {
        init(SEED, GameMode.AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const slot = engineSlotLoadedAt(0, 0);
        expect(slot).greaterThanOrEqual(0);
        buildEngineFrame();
        expect(engineRunIndexWithTexture(chunkTexture(slot))).equal(-1);
        registerTexture(chunkTexture(slot), CHUNK_SIZE, CHUNK_SIZE, true);
        expect(chunkBitmapReady(slot, 5, 5)).equal(false);
        expect(chunkBitmapReady(slot, 0, 0)).equal(true);
        buildEngineFrame();
        expect(engineRunIndexWithTexture(chunkTexture(slot))).equal(0);
        expect(engineRun(0, 1)).equal(1);
    });
});

describe('frame lights', () => {
    test('writes every shining light in the GPU light layout, cones as aim and edge cosines', () => {
        const player = playerAt(600, 300);
        player.pos.direction = 0;
        const torch = room().add(spawnTorch(player), 0, 0);
        room().flickerLights(0.1);
        room().gatherLights();
        room().refreshLitAreas();
        buildFrame();
        const lights = frame.lights;
        expect(frame.lightCount).greaterThanOrEqual(2);
        expect(lights[0]).equal(600);
        expect(lights[2]).equal(1400);
        expect(lights[11]).equal(1);
        expect(lights[14]).equal(-2);
        let torchOffset = -1;
        for (let i = 0; i < frame.lightCount; i++) {
            if (lights[i * FLOATS_PER_LIGHT + 2] === 700) torchOffset = i * FLOATS_PER_LIGHT;
        }
        expect(torchOffset).greaterThan(0);
        expect(lights[torchOffset + 12]).closeTo(1, 1e-6);
        expect(lights[torchOffset + 14]).closeTo(<f32>Math.cos(0.6), 1e-6);
        expect(lights[torchOffset + 15]).closeTo(1, 1e-6);
        expect(lights[torchOffset + 16]).closeTo(1.8, 1e-6);
        expect(torch.id).greaterThan(player.id);
    });

    test('builds a fan for each lit area and rebuilds them only when something changed', () => {
        playerAt(600, 300);
        room().gatherLights();
        room().refreshLitAreas();
        buildFrame();
        expect(frame.fanCount[0]).greaterThan(0);
        const version = frame.fanVersion;
        room().gatherLights();
        room().refreshLitAreas();
        buildFrame();
        expect(frame.fanVersion).equal(version);
    });

    test('casts shadows from bodies for coloured lights but never for sight', () => {
        playerAt(600, 300);
        addLamp(700, 300);
        addZombie(800, 300);
        room().flickerLights(0.1);
        room().gatherLights();
        room().refreshLitAreas();
        buildFrame();
        expect(frame.shadowCount[0]).equal(0);
        let shadowed: u32 = 0;
        for (let i = 1; i < frame.lightCount; i++) shadowed += frame.shadowCount[i];
        expect(shadowed).greaterThan(0);
        expect(frame.hasGlow).equal(true);
    });

    test('lists remembered chunks in view once the player has seen them', () => {
        const game = new Game(SEED, GameMode.AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        game.systems.update(0);
        game.lighting!.update(0);
        const builder = new FrameBuilder();
        builder.build(game);
        expect(builder.memoryCount).greaterThan(0);
    });

    test('lights nothing when the frame is unlit', () => {
        playerAt(600, 300);
        room().gatherLights();
        room().lighting = null;
        buildFrame();
        expect(frame.lightCount).equal(0);
        expect(frame.memoryCount).equal(0);
        expect(frame.spriteCount).greaterThan(0);
    });
});
