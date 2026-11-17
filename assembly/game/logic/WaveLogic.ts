import { Entity } from '../../core/Entity';
import { Health, HealthListener } from '../../core/components/Health';
import { spawnZombie } from '../../core/factories/EnemyFactory';
import { TopDownLevel } from '../../core/level/TopDownLevel';
import { Pool, PoolFactory } from '../../lib/Pool';
import { Vector } from '../../lib/geometry/Vector';
import { Chunk } from '../../world/Chunk';
import { Random } from '../../world/random';
import { DeadBodies } from './DeadBodies';
import { EndGameOnDeath, GameLogic } from './GameLogic';
import { EngineEvent, EngineEvents } from '../EngineEvents';

const OFFSCREEN_SPAWN_MARGIN: f64 = 64;
const SPAWN_SEARCH_RADIUS: f64 = 1400;
const WAVE_GROWTH: f64 = 1.5;
const FIRST_WAVE_EXTRA: f64 = 3;
const ZOMBIE_HEALTH: f64 = 100;
const KILL_SCORE: i32 = 10;
const WAVE_SCORE: i32 = 100;

class WaveZombieDied extends HealthListener {
    constructor(private logic: WaveLogic, private zombie: Entity) {
        super();
    }

    onDeath(health: Health): void {
        this.logic.zombieKilled(this.zombie);
    }
}

class WaveZombieMaker extends PoolFactory<Entity> {
    constructor(private logic: WaveLogic) {
        super();
    }

    create(): Entity {
        return this.logic.createZombie();
    }
}

export class WaveLogic extends GameLogic {
    private level: TopDownLevel;
    private random: Random;
    private events: EngineEvents;
    private player: Entity | null = null;
    private zombies: Entity[] = [];
    private zombiePool!: Pool<Entity>;
    private deadBodies: DeadBodies;
    private zombiesLeft: i32 = 0;
    private open: Vector[] = [];
    private spawnPoints: Vector[] = [];

    constructor(level: TopDownLevel, random: Random, events: EngineEvents) {
        super();
        this.hasWaves = true;
        this.level = level;
        this.random = random;
        this.events = events;
        this.deadBodies = new DeadBodies(level);
        this.zombiePool = new Pool<Entity>(new WaveZombieMaker(this));
        level.chunks.on(this);
    }

    start(player: Entity): void {
        this.player = player;
        player.components.health!.on(new EndGameOnDeath(this));
        this.spawnWave();
    }

    createZombie(): Entity {
        const zombie = spawnZombie(this.player!, this.random);
        zombie.components.health!.on(new WaveZombieDied(this, zombie));
        this.level.addEntity(zombie);
        this.zombies.push(zombie);
        return zombie;
    }

    zombieKilled(zombie: Entity): void {
        zombie.release();
        this.deadBodies.place(zombie.pos);
        this.score += KILL_SCORE;
        this.zombiesLeft--;
        if (this.zombiesLeft === 0) {
            this.spawnWave();
            this.score += WAVE_SCORE;
        }
    }

    spawnWave(): void {
        this.wave++;
        const numberOfZombies = <i32>Math.trunc(<f64>this.wave * WAVE_GROWTH + FIRST_WAVE_EXTRA);
        const spawnPoints = this.findOffscreenSpawnPoints();
        for (let i = 0; i < numberOfZombies; i++) {
            const zombie = this.zombiePool.acquire();
            zombie.components.health!.set(ZOMBIE_HEALTH);
            if (spawnPoints > 0) {
                zombie.pos.copy(unchecked(this.spawnPoints[i % spawnPoints]));
            }
        }
        this.zombiesLeft = numberOfZombies;
        this.events.push(EngineEvent.WAVE_STARTED, this.wave, numberOfZombies, 0);
    }

    onChunkUnloaded(chunk: Chunk): void {
        const zombies = this.zombies;
        let spawnPoints = -1;
        let recycled = 0;
        for (let i = 0; i < zombies.length; i++) {
            const zombie = unchecked(zombies[i]);
            if (!zombie.active || !chunk.contains(zombie.pos)) continue;
            if (spawnPoints < 0) spawnPoints = this.findOffscreenSpawnPoints();
            if (spawnPoints > 0) {
                zombie.pos.copy(unchecked(this.spawnPoints[recycled % spawnPoints]));
                recycled++;
            }
        }
    }

    private findOffscreenSpawnPoints(): i32 {
        const player = this.player!.pos;
        const camera = this.level.camera;
        const openCount = this.level.tileMap.openFloorNear(player, SPAWN_SEARCH_RADIUS, this.open);
        const spawnPoints = this.spawnPoints;
        spawnPoints.length = 0;
        for (let i = 0; i < openCount; i++) {
            const point = unchecked(this.open[i]);
            if (!camera.isInCurrentOrUpcomingView(point, OFFSCREEN_SPAWN_MARGIN)) spawnPoints.push(point);
        }
        if (spawnPoints.length > 0) {
            this.shuffleSpawnPoints();
            return spawnPoints.length;
        }
        for (let i = 0; i < openCount; i++) {
            this.insertFarthestFirst(unchecked(this.open[i]), player);
        }
        return spawnPoints.length;
    }

    private shuffleSpawnPoints(): void {
        const points = this.spawnPoints;
        for (let i = points.length - 1; i > 0; i--) {
            const j = this.random.int(0, i);
            const held = unchecked(points[i]);
            unchecked(points[i] = points[j]);
            unchecked(points[j] = held);
        }
    }

    private insertFarthestFirst(point: Vector, player: Vector): void {
        const points = this.spawnPoints;
        points.push(point);
        const distance = point.distanceTo(player);
        let at = points.length - 1;
        while (at > 0 && unchecked(points[at - 1]).distanceTo(player) < distance) {
            unchecked(points[at] = points[at - 1]);
            at--;
        }
        unchecked(points[at] = point);
    }
}
