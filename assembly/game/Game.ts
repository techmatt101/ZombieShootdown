import { Entity } from '../core/Entity';
import { Systems } from '../core/systems/System';
import { LogicSystem } from '../core/systems/LogicSystem';
import { LightingSystem } from '../core/systems/LightingSystem';
import { CollisionSystem } from '../core/systems/CollisionSystem';
import { InteractionSystem } from '../core/systems/InteractionSystem';
import { AISystem } from '../core/systems/AISystem';
import { TopDownLevel } from '../core/level/TopDownLevel';
import { DoorSpawner } from '../core/level/DoorSpawner';
import { LampSpawner } from '../core/level/LampSpawner';
import { WallLightSpawner } from '../core/level/WallLightSpawner';
import { spawnPointer } from '../core/factories/InterfaceFactory';
import { spawnBullet, spawnGun, spawnMuzzleFlash, giveGun } from '../core/factories/WeaponFactory';
import { animateFiring, spawnPlayer, spawnTorch } from '../core/factories/PlayerFactory';
import { Pool, PoolFactory } from '../lib/Pool';
import { Vector } from '../lib/geometry/Vector';
import { LightField } from '../lighting/LightField';
import { MapMemory } from '../lighting/MapMemory';
import { ChunkStreamer } from '../world/ChunkStreamer';
import { CHUNK_SIZE } from '../world/constants';
import { Random } from '../world/random';
import { TileMap } from '../world/TileMap';
import { AmbientLogic } from './logic/AmbientLogic';
import { GameLogic, GameOverListener } from './logic/GameLogic';
import { WaveLogic } from './logic/WaveLogic';
import { EngineEvent } from './EngineEvents';
import { Scene } from './Scene';

export enum GameMode {
    WAVES,
    AMBIENT,
    BUNNIES,
}

const RANDOM_SALT: u32 = 0x5bd1e995;

class BulletMaker extends PoolFactory<Entity> {
    constructor(private level: TopDownLevel) {
        super();
    }

    create(): Entity {
        const bullet = spawnBullet();
        this.level.addEntity(bullet);
        return bullet;
    }
}

class ReportGameOver extends GameOverListener {
    constructor(private game: Game) {
        super();
    }

    onGameOver(logic: GameLogic): void {
        this.game.end();
    }
}

export class Game extends Scene {
    tileMap: TileMap;
    systems: Systems = new Systems();
    collisionSystem!: CollisionSystem;
    level!: TopDownLevel;
    logic!: GameLogic;
    random: Random;
    player!: Entity;
    pointer!: Entity;
    gun!: Entity;
    isOver: bool = false;
    private lightField!: LightField;

    constructor(seed: i32, mode: GameMode, screenCentreX: f64, screenCentreY: f64) {
        super(screenCentreX, screenCentreY);
        this.random = new Random(<u32>seed ^ RANDOM_SALT);
        const chunks = new ChunkStreamer(seed);
        this.chunks = chunks;
        this.tileMap = new TileMap(chunks);
        chunks.on(this.events);
        const memory = new MapMemory(chunks);
        this.memory = memory;
        this.lightField = new LightField(this.tileMap, memory);
        this.lighting = this.lightField;

        this.systems.schedule(new LogicSystem());
        this.systems.schedule(new LightingSystem(this.lightField, this.camera));
        this.collisionSystem = new CollisionSystem(this.tileMap);
        this.systems.schedule(this.collisionSystem);
        this.systems.schedule(new InteractionSystem());
        this.systems.schedule(this.renderSystem);
        this.systems.schedule(new AISystem(this.tileMap));

        const level = new TopDownLevel(chunks, this.tileMap, this.camera, this.systems);
        this.level = level;
        new DoorSpawner(level);
        new LampSpawner(level);
        new WallLightSpawner(level);
        this.logic = mode === GameMode.AMBIENT ? <GameLogic>new AmbientLogic(level, this.random) : <GameLogic>new WaveLogic(level, this.random, this.events);
        this.logic.onGameOver(new ReportGameOver(this));

        this.pointer = spawnPointer(this.input, this.camera);
        level.addEntity(this.pointer);
        const bulletPool = new Pool<Entity>(new BulletMaker(level));
        this.gun = spawnGun(bulletPool);
        this.player = spawnPlayer(new Vector(), this.input);
        const gun = this.gun.components.gun!;
        giveGun(this.player, gun);
        animateFiring(this.player, gun);
        level.addEntity(this.player);
        level.addEntity(spawnTorch(this.player));
        level.addEntity(this.gun);
        level.addEntity(spawnMuzzleFlash(gun, this.player));

        const spawnChunkCentre = new Vector(CHUNK_SIZE / 2, CHUNK_SIZE / 2);
        chunks.loadAllAround(spawnChunkCentre, screenCentreX, screenCentreY);
        this.tileMap.spawnPoint(this.player.pos);
        this.player.components.movement!.clearPath();

        level.setObjectToFollow(this.player);
        this.camera.jumpToTarget();
        this.logic.start(this.player);
    }

    entities(): Entity[] {
        return this.level.getEntities();
    }

    update(dt: f64): void {
        this.chunks!.update(this.camera.focus, this.camera.halfView.x, this.camera.halfView.y);
        this.systems.update(dt);
        this.camera.update(dt);
        this.lightField.update(dt);
    }

    end(): void {
        if (this.isOver) return;
        this.isOver = true;
        this.events.push(EngineEvent.GAME_OVER, this.logic.score, this.logic.wave, 0);
    }
}
