import { Entity } from '../Entity';
import { fitWallLight, spawnWallLight } from '../factories/WallLightFactory';
import { TopDownLevel } from './TopDownLevel';
import { SpawnTag, spawnKeyOf } from './spawnKeys';
import { Pool, PoolFactory } from '../../lib/Pool';
import { Chunk } from '../../world/Chunk';
import { ChunkListener } from '../../world/ChunkStreamer';
import { FLOATS_PER_WALL_LIGHT_SPAWN } from '../../world/generateChunk';

class WallLightMaker extends PoolFactory<Entity> {
    constructor(private level: TopDownLevel) {
        super();
    }

    create(): Entity {
        const wallLight = spawnWallLight();
        this.level.addEntity(wallLight);
        return wallLight;
    }
}

export class WallLightSpawner extends ChunkListener {
    private pool: Pool<Entity>;
    private lightsByChunk: Map<u64, Entity[]> = new Map<u64, Entity[]>();
    private keyOfLight: Map<Entity, u64> = new Map<Entity, u64>();
    private brokenKeys: Set<u64> = new Set<u64>();

    constructor(level: TopDownLevel) {
        super();
        this.pool = new Pool<Entity>(new WallLightMaker(level));
        level.chunks.on(this);
    }

    onChunkLoaded(chunk: Chunk): void {
        if (chunk.wallLightSpawnFloats === 0) return;
        const spawns = chunk.wallLightSpawns;
        const mounted: Entity[] = [];
        for (let i = 0; i < chunk.wallLightSpawnFloats; i += FLOATS_PER_WALL_LIGHT_SPAWN) {
            const lightKey = spawnKeyOf(chunk, SpawnTag.WALL_LIGHT, i / FLOATS_PER_WALL_LIGHT_SPAWN);
            const wallLight = this.pool.acquire();
            fitWallLight(wallLight, <f64>unchecked(spawns[i]), <f64>unchecked(spawns[i + 1]), <f64>unchecked(spawns[i + 2]),
                <f64>unchecked(spawns[i + 3]), this.brokenKeys.has(lightKey));
            this.keyOfLight.set(wallLight, lightKey);
            mounted.push(wallLight);
        }
        this.lightsByChunk.set(chunk.key, mounted);
    }

    onChunkUnloaded(chunk: Chunk): void {
        if (!this.lightsByChunk.has(chunk.key)) return;
        const mounted = this.lightsByChunk.get(chunk.key);
        for (let i = 0; i < mounted.length; i++) {
            const wallLight = unchecked(mounted[i]);
            if (this.keyOfLight.has(wallLight) && wallLight.components.lamp!.isBroken) {
                this.brokenKeys.add(this.keyOfLight.get(wallLight));
            }
            this.keyOfLight.delete(wallLight);
            wallLight.release();
        }
        this.lightsByChunk.delete(chunk.key);
    }
}
