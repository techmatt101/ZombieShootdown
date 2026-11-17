import { Entity } from '../../core/Entity';
import { Health, HealthListener } from '../../core/components/Health';
import { spawnZombie } from '../../core/factories/EnemyFactory';
import { TopDownLevel } from '../../core/level/TopDownLevel';
import { SpawnTag, spawnKeyOf } from '../../core/level/spawnKeys';
import { Pool, PoolFactory } from '../../lib/Pool';
import { Chunk } from '../../world/Chunk';
import { Random } from '../../world/random';
import { DeadBodies } from './DeadBodies';
import { EndGameOnDeath, GameLogic } from './GameLogic';

const ZOMBIE_HEALTH: f64 = 100;
const KILL_SCORE: i32 = 10;

class AmbientZombieDied extends HealthListener {
    constructor(private logic: AmbientLogic, private zombie: Entity) {
        super();
    }

    onDeath(health: Health): void {
        this.logic.zombieKilled(this.zombie);
    }
}

class AmbientZombieMaker extends PoolFactory<Entity> {
    constructor(private logic: AmbientLogic) {
        super();
    }

    create(): Entity {
        return this.logic.createZombie();
    }
}

export class AmbientLogic extends GameLogic {
    private level: TopDownLevel;
    private random: Random;
    private player: Entity | null = null;
    private zombiePool!: Pool<Entity>;
    private deadBodies: DeadBodies;
    private aliveBySpawn: Map<u64, Entity> = new Map<u64, Entity>();
    private spawnOf: Map<Entity, u64> = new Map<Entity, u64>();
    private killedSpawns: Set<u64> = new Set<u64>();
    private releasing: Entity[] = [];

    constructor(level: TopDownLevel, random: Random) {
        super();
        this.level = level;
        this.random = random;
        this.deadBodies = new DeadBodies(level);
        this.zombiePool = new Pool<Entity>(new AmbientZombieMaker(this));
        level.chunks.on(this);
    }

    get aliveCount(): i32 {
        return this.aliveBySpawn.size;
    }

    start(player: Entity): void {
        this.player = player;
        player.components.health!.on(new EndGameOnDeath(this));
        const chunks = this.level.chunks.loaded();
        for (let i = 0; i < chunks.length; i++) {
            this.onChunkLoaded(unchecked(chunks[i]));
        }
    }

    createZombie(): Entity {
        const zombie = spawnZombie(this.player!, this.random);
        zombie.components.health!.on(new AmbientZombieDied(this, zombie));
        this.level.addEntity(zombie);
        return zombie;
    }

    spawnKeyOfZombie(zombie: Entity): u64 {
        return this.spawnOf.has(zombie) ? this.spawnOf.get(zombie) : 0;
    }

    onChunkLoaded(chunk: Chunk): void {
        if (this.player === null) return;
        const spawns = chunk.zombieSpawns;
        for (let i = 0; i < chunk.zombieSpawnFloats; i += 2) {
            const spawnKey = spawnKeyOf(chunk, SpawnTag.ZOMBIE, i / 2);
            if (this.killedSpawns.has(spawnKey) || this.aliveBySpawn.has(spawnKey)) continue;
            const zombie = this.zombiePool.acquire();
            zombie.components.health!.set(ZOMBIE_HEALTH);
            zombie.pos.set(<f64>unchecked(spawns[i]), <f64>unchecked(spawns[i + 1]));
            this.aliveBySpawn.set(spawnKey, zombie);
            this.spawnOf.set(zombie, spawnKey);
        }
    }

    onChunkUnloaded(chunk: Chunk): void {
        const releasing = this.releasing;
        releasing.length = 0;
        const alive = this.aliveBySpawn.values();
        for (let i = 0; i < alive.length; i++) {
            if (chunk.contains(unchecked(alive[i]).pos)) releasing.push(unchecked(alive[i]));
        }
        for (let i = 0; i < releasing.length; i++) {
            this.release(unchecked(releasing[i]));
        }
    }

    zombieKilled(zombie: Entity): void {
        if (this.spawnOf.has(zombie)) this.killedSpawns.add(this.spawnOf.get(zombie));
        this.score += KILL_SCORE;
        this.deadBodies.place(zombie.pos);
        this.release(zombie);
    }

    private release(zombie: Entity): void {
        zombie.release();
        if (!this.spawnOf.has(zombie)) return;
        this.aliveBySpawn.delete(this.spawnOf.get(zombie));
        this.spawnOf.delete(zombie);
    }
}
