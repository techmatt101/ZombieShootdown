import { Entity } from 'apparatus/sim/core/Entity';
import { TopDownLevel } from 'apparatus/sim/core/level/TopDownLevel';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { Pool, PoolFactory } from 'apparatus/sim/util/Pool';
import { Listener } from 'apparatus/sim/util/Signal';
import { Random } from 'apparatus/contract/math/random';
import { chunkIndexOf } from 'apparatus/sim/world/ChunkStreamer';
import { Health } from 'apparatus/combat/sim/Health';
import { ZsEvent, ZsEvents } from '../../contract/game/ZsEvents';
import { ZsChunkData } from '../../contract/world/ZsChunkData';
import { spawnZombie } from '../entities/zombies';
import { slotsOf } from '../ZsSlots';
import { DeadBodies } from './DeadBodies';
import { EndGameOnDeath, GameLogic } from './GameLogic';

const OFFSCREEN_SPAWN_MARGIN : number = 64;
const SPAWN_SEARCH_RADIUS : number = 1400;
const WAVE_GROWTH : number = 1.5;
const FIRST_WAVE_EXTRA : number = 3;
export const ZOMBIE_HEALTH : number = 100;
export const KILL_SCORE : i32 = 10;
export const WAVE_SCORE : i32 = 100;

class WaveZombieDied extends Listener<Health> {
    private logic : WaveLogic;
    private zombie : Entity;

    constructor(logic : WaveLogic, zombie : Entity) {
        super();
        this.logic = logic;
        this.zombie = zombie;
    }

    hear(health : Health) : void {
        this.logic.zombieKilled(this.zombie);
    }
}

class WaveZombieMaker extends PoolFactory<Entity> {
    private logic : WaveLogic;

    constructor(logic : WaveLogic) {
        super();
        this.logic = logic;
    }

    create() : Entity {
        return this.logic.createZombie();
    }
}

class RecycleZombiesLeftBehind extends Listener<ZsChunkData> {
    private logic : WaveLogic;

    constructor(logic : WaveLogic) {
        super();
        this.logic = logic;
    }

    hear(chunk : ZsChunkData) : void {
        this.logic.chunkUnloaded(chunk);
    }
}

export function isInChunk(pos : Vector, chunk : ZsChunkData) : boolean {
    return chunkIndexOf(pos.x) === chunk.cx && chunkIndexOf(pos.y) === chunk.cy;
}

export class WaveLogic extends GameLogic {
    private level : TopDownLevel<ZsChunkData>;
    private random : Random;
    private events : ZsEvents;
    private player : Entity | null = null;
    private zombies : Entity[] = [];
    private zombiePool! : Pool<Entity>;
    private deadBodies : DeadBodies;
    private zombiesLeft : i32 = 0;
    private open : Vector[] = [];
    private spawnPoints : Vector[] = [];

    constructor(level : TopDownLevel<ZsChunkData>, random : Random, events : ZsEvents) {
        super();
        this.hasWaves = true;
        this.level = level;
        this.random = random;
        this.events = events;
        this.deadBodies = new DeadBodies(level);
        this.zombiePool = new Pool<Entity>(new WaveZombieMaker(this));
        level.getChunks().unloaded.on(new RecycleZombiesLeftBehind(this));
    }

    get bodies() : DeadBodies {
        return this.deadBodies;
    }

    start(player : Entity) : void {
        this.player = player;
        slotsOf(player).health!.died.on(new EndGameOnDeath(this));
        this.spawnWave();
    }

    createZombie() : Entity {
        const zombie = spawnZombie(this.player!, this.level.getTileMap(), this.random);
        slotsOf(zombie).health!.died.on(new WaveZombieDied(this, zombie));
        this.level.addEntity(zombie);
        this.zombies.push(zombie);
        return zombie;
    }

    zombieKilled(zombie : Entity) : void {
        zombie.release();
        this.deadBodies.place(zombie.pos);
        this.score += KILL_SCORE;
        this.zombiesLeft--;
        if (this.zombiesLeft === 0) {
            this.spawnWave();
            this.score += WAVE_SCORE;
        }
    }

    spawnWave() : void {
        this.wave++;
        const numberOfZombies = i32(Math.trunc(this.wave * WAVE_GROWTH + FIRST_WAVE_EXTRA));
        const spawnPoints = this.findOffscreenSpawnPoints();
        for (let i = 0; i < numberOfZombies; i++) {
            const zombie = this.zombiePool.acquire();
            slotsOf(zombie).health!.set(ZOMBIE_HEALTH);
            if (spawnPoints > 0) {
                zombie.pos.copy(this.spawnPoints[i % spawnPoints]);
            }
        }
        this.zombiesLeft = numberOfZombies;
        this.events.push(ZsEvent.WAVE_STARTED, this.wave, numberOfZombies, 0);
    }

    chunkUnloaded(chunk : ZsChunkData) : void {
        const zombies = this.zombies;
        let spawnPoints : i32 = -1;
        let recycled : i32 = 0;
        for (let i = 0; i < zombies.length; i++) {
            const zombie = zombies[i];
            if (!zombie.active || !isInChunk(zombie.pos, chunk)) continue;
            if (spawnPoints < 0) spawnPoints = this.findOffscreenSpawnPoints();
            if (spawnPoints > 0) {
                zombie.pos.copy(this.spawnPoints[recycled % spawnPoints]);
                recycled++;
            }
        }
    }

    private findOffscreenSpawnPoints() : i32 {
        const player = this.player!.pos;
        const camera = this.level.getCamera();
        const openCount = this.level.getTileMap().openFloorNearInto(player, SPAWN_SEARCH_RADIUS, this.open);
        const spawnPoints = this.spawnPoints;
        spawnPoints.length = 0;
        for (let i = 0; i < openCount; i++) {
            const point = this.open[i];
            if (!camera.isInCurrentOrUpcomingView(point, OFFSCREEN_SPAWN_MARGIN)) spawnPoints.push(point);
        }
        if (spawnPoints.length > 0) {
            this.shuffleSpawnPoints();
            return spawnPoints.length;
        }
        for (let i = 0; i < openCount; i++) {
            this.insertFarthestFirst(this.open[i], player);
        }
        return spawnPoints.length;
    }

    private shuffleSpawnPoints() : void {
        const points = this.spawnPoints;
        for (let i = points.length - 1; i > 0; i--) {
            const j = i32(this.random.int(0, i));
            const held = points[i];
            points[i] = points[j];
            points[j] = held;
        }
    }

    private insertFarthestFirst(point : Vector, player : Vector) : void {
        const points = this.spawnPoints;
        points.push(point);
        const distance = point.distanceTo(player);
        let at = points.length - 1;
        while (at > 0 && points[at - 1].distanceTo(player) < distance) {
            points[at] = points[at - 1];
            at--;
        }
        points[at] = point;
    }
}
