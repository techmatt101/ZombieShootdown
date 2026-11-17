import { Entity } from '../Entity';
import { fitLamp, spawnLamp } from '../factories/LampFactory';
import { TopDownLevel } from './TopDownLevel';
import { SpawnTag, spawnKeyOf } from './spawnKeys';
import { Pool, PoolFactory } from '../../lib/Pool';
import { Chunk } from '../../world/Chunk';
import { ChunkListener } from '../../world/ChunkStreamer';
import { FLOATS_PER_LAMP_SPAWN } from '../../world/generateChunk';

class RememberedLamp {
    constructor(public x: f64, public y: f64, public isBroken: bool) {}
}

class LampMaker extends PoolFactory<Entity> {
    constructor(private level: TopDownLevel) {
        super();
    }

    create(): Entity {
        const lamp = spawnLamp();
        this.level.addEntity(lamp);
        return lamp;
    }
}

export class LampSpawner extends ChunkListener {
    private pool: Pool<Entity>;
    private lampsByChunk: Map<u64, Entity[]> = new Map<u64, Entity[]>();
    private keyOfLamp: Map<Entity, u64> = new Map<Entity, u64>();
    private remembered: Map<u64, RememberedLamp> = new Map<u64, RememberedLamp>();

    constructor(level: TopDownLevel) {
        super();
        this.pool = new Pool<Entity>(new LampMaker(level));
        level.chunks.on(this);
    }

    onChunkLoaded(chunk: Chunk): void {
        if (chunk.lampSpawnFloats === 0) return;
        const spawns = chunk.lampSpawns;
        const placed: Entity[] = [];
        for (let i = 0; i < chunk.lampSpawnFloats; i += FLOATS_PER_LAMP_SPAWN) {
            const lampKey = spawnKeyOf(chunk, SpawnTag.LAMP, i / FLOATS_PER_LAMP_SPAWN);
            let x = <f64>unchecked(spawns[i]), y = <f64>unchecked(spawns[i + 1]);
            let isBroken = false;
            if (this.remembered.has(lampKey)) {
                const remembered = this.remembered.get(lampKey);
                x = remembered.x;
                y = remembered.y;
                isBroken = remembered.isBroken;
            }
            const lamp = this.pool.acquire();
            fitLamp(lamp, x, y, <f64>unchecked(spawns[i + 2]), isBroken);
            this.keyOfLamp.set(lamp, lampKey);
            placed.push(lamp);
        }
        this.lampsByChunk.set(chunk.key, placed);
    }

    onChunkUnloaded(chunk: Chunk): void {
        if (!this.lampsByChunk.has(chunk.key)) return;
        const lamps = this.lampsByChunk.get(chunk.key);
        for (let i = 0; i < lamps.length; i++) {
            const lamp = unchecked(lamps[i]);
            if (this.keyOfLamp.has(lamp)) {
                this.remembered.set(this.keyOfLamp.get(lamp), new RememberedLamp(lamp.pos.x, lamp.pos.y, lamp.components.lamp!.isBroken));
                this.keyOfLamp.delete(lamp);
            }
            lamp.release();
        }
        this.lampsByChunk.delete(chunk.key);
    }
}
