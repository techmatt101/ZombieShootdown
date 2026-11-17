import { Entity } from '../Entity';
import { Door, DoorListener } from '../components/Door';
import { fitDoor, spawnDoor } from '../factories/DoorFactory';
import { TopDownLevel } from './TopDownLevel';
import { SpawnTag, spawnKeyOf } from './spawnKeys';
import { Pool, PoolFactory } from '../../lib/Pool';
import { Chunk } from '../../world/Chunk';
import { ChunkListener } from '../../world/ChunkStreamer';

class DoorMaker extends PoolFactory<Entity> {
    constructor(private level: TopDownLevel, private spawner: DoorSpawner) {
        super();
    }

    create(): Entity {
        const door = spawnDoor(this.level.tileMap);
        door.components.door!.on(this.spawner);
        this.level.addEntity(door);
        return door;
    }
}

export class DoorSpawner extends DoorListener {
    private pool!: Pool<Entity>;
    private doorsByChunk: Map<u64, Entity[]> = new Map<u64, Entity[]>();
    private keyOfDoor: Map<Door, u64> = new Map<Door, u64>();
    private openDoorKeys: Set<u64> = new Set<u64>();

    constructor(level: TopDownLevel) {
        super();
        this.pool = new Pool<Entity>(new DoorMaker(level, this));
        level.chunks.on(new DoorChunkWatcher(this));
    }

    placeDoors(chunk: Chunk): void {
        if (chunk.doorCount === 0) return;
        const placed: Entity[] = [];
        for (let i = 0; i < chunk.doorCount; i++) {
            const chunkDoor = unchecked(chunk.doors[i]);
            const doorKey = spawnKeyOf(chunk, SpawnTag.DOOR, chunkDoor.side);
            const door = this.pool.acquire();
            fitDoor(door, chunk, chunkDoor, this.openDoorKeys.has(doorKey));
            this.keyOfDoor.set(door.components.door!, doorKey);
            placed.push(door);
        }
        this.doorsByChunk.set(chunk.key, placed);
    }

    removeDoors(chunk: Chunk): void {
        if (!this.doorsByChunk.has(chunk.key)) return;
        const doors = this.doorsByChunk.get(chunk.key);
        for (let i = 0; i < doors.length; i++) {
            const door = unchecked(doors[i]);
            door.release();
            this.keyOfDoor.delete(door.components.door!);
        }
        this.doorsByChunk.delete(chunk.key);
    }

    onToggled(door: Door): void {
        if (!this.keyOfDoor.has(door)) return;
        const doorKey = this.keyOfDoor.get(door);
        if (door.isOpen) {
            this.openDoorKeys.add(doorKey);
        } else {
            this.openDoorKeys.delete(doorKey);
        }
    }
}

class DoorChunkWatcher extends ChunkListener {
    constructor(private spawner: DoorSpawner) {
        super();
    }

    onChunkLoaded(chunk: Chunk): void {
        this.spawner.placeDoors(chunk);
    }

    onChunkUnloaded(chunk: Chunk): void {
        this.spawner.removeDoors(chunk);
    }
}
