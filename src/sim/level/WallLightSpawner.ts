import { Entity } from 'apparatus/sim/core/Entity';
import { TopDownLevel } from 'apparatus/sim/core/level/TopDownLevel';
import { PoolFactory } from 'apparatus/sim/util/Pool';
import { ChunkSpawner } from 'apparatus/sim/world/ChunkSpawner';
import { FLOATS_PER_WALL_LIGHT_SPAWN, ZsChunkData } from '../../contract/world/ZsChunkData';
import { fitWallLight, spawnWallLight } from '../entities/lamps';
import { slotsOf } from '../ZsSlots';

export class BrokenWallLight {
    readonly isBroken : boolean = true;
}

const BROKEN : BrokenWallLight = new BrokenWallLight();

class WallLightMaker extends PoolFactory<Entity> {
    private level : TopDownLevel<ZsChunkData>;

    constructor(level : TopDownLevel<ZsChunkData>) {
        super();
        this.level = level;
    }

    create() : Entity {
        const wallLight = spawnWallLight();
        this.level.addEntity(wallLight);
        return wallLight;
    }
}

export class WallLightSpawner extends ChunkSpawner<ZsChunkData, BrokenWallLight> {
    constructor(level : TopDownLevel<ZsChunkData>) {
        super(new WallLightMaker(level));
        this.listen(level.getChunks());
    }

    spawnCount(chunk : ZsChunkData) : i32 {
        return i32(chunk.wallLightSpawns.length / FLOATS_PER_WALL_LIGHT_SPAWN);
    }

    fit(wallLight : Entity, chunk : ZsChunkData, index : i32, remembered : BrokenWallLight | null) : void {
        const spawns = chunk.wallLightSpawns, at = index * FLOATS_PER_WALL_LIGHT_SPAWN;
        fitWallLight(wallLight, f64(spawns[at]), f64(spawns[at + 1]), f64(spawns[at + 2]), f64(spawns[at + 3]), remembered !== null);
    }

    remember(wallLight : Entity, remembered : BrokenWallLight | null) : BrokenWallLight | null {
        return slotsOf(wallLight).lamp!.isBroken ? BROKEN : remembered;
    }
}
