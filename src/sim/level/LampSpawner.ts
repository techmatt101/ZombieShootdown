import { Entity } from 'apparatus/sim/core/Entity';
import { TopDownLevel } from 'apparatus/sim/core/level/TopDownLevel';
import { PoolFactory } from 'apparatus/sim/util/Pool';
import { ChunkSpawner } from 'apparatus/sim/world/ChunkSpawner';
import { FLOATS_PER_LAMP_SPAWN, ZsChunkData } from '../../contract/world/ZsChunkData';
import { fitLamp, spawnLamp } from '../entities/lamps';
import { slotsOf } from '../ZsSlots';

export class RememberedLamp {
    x : number;
    y : number;
    isBroken : boolean;

    constructor(x : number, y : number, isBroken : boolean) {
        this.x = x;
        this.y = y;
        this.isBroken = isBroken;
    }
}

class LampMaker extends PoolFactory<Entity> {
    private level : TopDownLevel<ZsChunkData>;

    constructor(level : TopDownLevel<ZsChunkData>) {
        super();
        this.level = level;
    }

    create() : Entity {
        const lamp = spawnLamp();
        this.level.addEntity(lamp);
        return lamp;
    }
}

export class LampSpawner extends ChunkSpawner<ZsChunkData, RememberedLamp> {
    constructor(level : TopDownLevel<ZsChunkData>) {
        super(new LampMaker(level));
        this.listen(level.getChunks());
    }

    spawnCount(chunk : ZsChunkData) : i32 {
        return i32(chunk.lampSpawns.length / FLOATS_PER_LAMP_SPAWN);
    }

    fit(lamp : Entity, chunk : ZsChunkData, index : i32, remembered : RememberedLamp | null) : void {
        const spawns = chunk.lampSpawns, at = index * FLOATS_PER_LAMP_SPAWN;
        const tintRoll = f64(spawns[at + 2]);
        if (remembered !== null) {
            fitLamp(lamp, remembered.x, remembered.y, tintRoll, remembered.isBroken);
        } else {
            fitLamp(lamp, f64(spawns[at]), f64(spawns[at + 1]), tintRoll, false);
        }
    }

    remember(lamp : Entity, remembered : RememberedLamp | null) : RememberedLamp | null {
        return new RememberedLamp(lamp.pos.x, lamp.pos.y, slotsOf(lamp).lamp!.isBroken);
    }
}
