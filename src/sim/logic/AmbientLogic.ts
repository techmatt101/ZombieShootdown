import { Entity } from 'apparatus/sim/core/Entity';
import { TopDownLevel } from 'apparatus/sim/core/level/TopDownLevel';
import { Pool, PoolFactory } from 'apparatus/sim/util/Pool';
import { Listener } from 'apparatus/sim/util/Signal';
import { spawnKey } from 'apparatus/sim/world/ChunkSpawner';
import { Random } from 'apparatus/contract/math/random';
import { Health } from 'apparatus/combat/sim/Health';
import { FLOATS_PER_ZOMBIE_SPAWN, ZsChunkData } from '../../contract/world/ZsChunkData';
import { spawnZombie } from '../entities/zombies';
import { slotsOf } from '../ZsSlots';
import { DeadBodies } from './DeadBodies';
import { EndGameOnDeath, GameLogic } from './GameLogic';
import { KILL_SCORE, ZOMBIE_HEALTH, isInChunk } from './WaveLogic';

export const NO_SPAWN : number = -1;

class AmbientZombieDied extends Listener<Health> {
    private logic : AmbientLogic;
    private zombie : Entity;

    constructor(logic : AmbientLogic, zombie : Entity) {
        super();
        this.logic = logic;
        this.zombie = zombie;
    }

    hear(health : Health) : void {
        this.logic.zombieKilled(this.zombie);
    }
}

class AmbientZombieMaker extends PoolFactory<Entity> {
    private logic : AmbientLogic;

    constructor(logic : AmbientLogic) {
        super();
        this.logic = logic;
    }

    create() : Entity {
        return this.logic.createZombie();
    }
}

class SpawnsLoadedZombies extends Listener<ZsChunkData> {
    private logic : AmbientLogic;

    constructor(logic : AmbientLogic) {
        super();
        this.logic = logic;
    }

    hear(chunk : ZsChunkData) : void {
        this.logic.chunkLoaded(chunk);
    }
}

class ReleasesUnloadedZombies extends Listener<ZsChunkData> {
    private logic : AmbientLogic;

    constructor(logic : AmbientLogic) {
        super();
        this.logic = logic;
    }

    hear(chunk : ZsChunkData) : void {
        this.logic.chunkUnloaded(chunk);
    }
}

export class AmbientLogic extends GameLogic {
    private level : TopDownLevel<ZsChunkData>;
    private random : Random;
    private player : Entity | null = null;
    private zombiePool! : Pool<Entity>;
    private deadBodies : DeadBodies;
    private alive : Entity[] = [];
    private aliveSpawns : Set<number> = new Set<number>();
    private spawnOf : Map<Entity, number> = new Map<Entity, number>();
    private killedSpawns : Set<number> = new Set<number>();
    private releasing : Entity[] = [];

    constructor(level : TopDownLevel<ZsChunkData>, random : Random) {
        super();
        this.level = level;
        this.random = random;
        this.deadBodies = new DeadBodies(level);
        this.zombiePool = new Pool<Entity>(new AmbientZombieMaker(this));
        const chunks = level.getChunks();
        chunks.loaded.on(new SpawnsLoadedZombies(this));
        chunks.unloaded.on(new ReleasesUnloadedZombies(this));
    }

    get aliveCount() : i32 {
        return this.alive.length;
    }

    get bodies() : DeadBodies {
        return this.deadBodies;
    }

    start(player : Entity) : void {
        this.player = player;
        slotsOf(player).health!.died.on(new EndGameOnDeath(this));
        const chunks = this.level.getChunks().chunks();
        for (let i = 0; i < chunks.length; i++) {
            this.chunkLoaded(chunks[i]);
        }
    }

    createZombie() : Entity {
        const zombie = spawnZombie(this.player!, this.level.getTileMap(), this.random);
        slotsOf(zombie).health!.died.on(new AmbientZombieDied(this, zombie));
        this.level.addEntity(zombie);
        return zombie;
    }

    spawnKeyOfZombie(zombie : Entity) : number {
        return this.spawnOf.has(zombie) ? this.spawnOf.get(zombie)! : NO_SPAWN;
    }

    chunkLoaded(chunk : ZsChunkData) : void {
        if (this.player === null) return;
        const spawns = chunk.zombieSpawns;
        for (let i = 0; i < spawns.length; i += FLOATS_PER_ZOMBIE_SPAWN) {
            const key = spawnKey(chunk.cx, chunk.cy, i32(i / FLOATS_PER_ZOMBIE_SPAWN));
            if (this.killedSpawns.has(key) || this.aliveSpawns.has(key)) continue;
            const zombie = this.zombiePool.acquire();
            slotsOf(zombie).health!.set(ZOMBIE_HEALTH);
            zombie.pos.set(f64(spawns[i]), f64(spawns[i + 1]));
            this.alive.push(zombie);
            this.aliveSpawns.add(key);
            this.spawnOf.set(zombie, key);
        }
    }

    chunkUnloaded(chunk : ZsChunkData) : void {
        const releasing = this.releasing;
        releasing.length = 0;
        const alive = this.alive;
        for (let i = 0; i < alive.length; i++) {
            if (isInChunk(alive[i].pos, chunk)) releasing.push(alive[i]);
        }
        for (let i = 0; i < releasing.length; i++) {
            this.release(releasing[i]);
        }
    }

    zombieKilled(zombie : Entity) : void {
        if (this.spawnOf.has(zombie)) this.killedSpawns.add(this.spawnOf.get(zombie)!);
        this.score += KILL_SCORE;
        this.deadBodies.place(zombie.pos);
        this.release(zombie);
    }

    private release(zombie : Entity) : void {
        zombie.release();
        if (!this.spawnOf.has(zombie)) return;
        this.aliveSpawns.delete(this.spawnOf.get(zombie)!);
        this.spawnOf.delete(zombie);
        const alive = this.alive;
        for (let i = 0; i < alive.length; i++) {
            if (alive[i] !== zombie) continue;
            alive.splice(i, 1);
            return;
        }
    }
}
