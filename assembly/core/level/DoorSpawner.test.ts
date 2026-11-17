import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { DoorSpawner } from './DoorSpawner';
import { Entity, EntityKind } from '../Entity';
import { TopDownLevel } from './TopDownLevel';
import { Systems } from '../systems/System';
import { Camera } from '../../lib/Camera';
import { spawnPlayer } from '../factories/PlayerFactory';
import { InputState } from '../../lib/InputState';
import { Vector } from '../../lib/geometry/Vector';
import { generatedChunk } from '../../testing/worldFixtures';
import { FLOOR } from '../../world/constants';
import { Chunk } from '../../world/Chunk';
import { ChunkStreamer } from '../../world/ChunkStreamer';
import { TileMap } from '../../world/TileMap';
import { DOOR_SIDE_TOP } from '../../world/generateChunk';

const TEST_SEED: i32 = 0;
const SCREEN_CENTRE_X: f64 = 600;
const SCREEN_CENTRE_Y: f64 = 300;

function levelOn(chunks: ChunkStreamer): TopDownLevel {
    return new TopDownLevel(chunks, new TileMap(chunks), new Camera(SCREEN_CENTRE_X, SCREEN_CENTRE_Y), new Systems());
}

function chunkWithDoor(cx: i32): Chunk {
    const chunk = generatedChunk(3, cx, 0);
    chunk.doorCount = 0;
    chunk.addDoor(DOOR_SIDE_TOP, 5, 2);
    return chunk;
}

function doors(entities: Entity[]): i32 {
    let count = 0;
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === EntityKind.DOOR) count++;
    }
    return count;
}

function activeDoors(entities: Entity[]): Entity[] {
    const active: Entity[] = [];
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.kind === EntityKind.DOOR && entity.active) active.push(entity);
    }
    return active;
}

describe('DoorSpawner', () => {
    test('places a door entity for every doorway in loaded chunks and removes them on unload', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new DoorSpawner(level);
        chunks.load(chunkWithDoor(0));
        chunks.load(chunkWithDoor(1));
        expect(activeDoors(level.getEntities()).length).equal(2);
        chunks.unload(chunks.chunkAt(0, 0)!);
        expect(activeDoors(level.getEntities()).length).equal(1);
    });

    test('reuses door entities from its pool', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new DoorSpawner(level);
        chunks.load(chunkWithDoor(0));
        chunks.unload(chunks.chunkAt(0, 0)!);
        chunks.load(chunkWithDoor(5));
        expect(doors(level.getEntities())).equal(1);
    });

    test('remembers which doors were left open when a chunk is reloaded', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        const tileMap = level.tileMap;
        new DoorSpawner(level);
        chunks.load(chunkWithDoor(0));
        const opener = spawnPlayer(new Vector(-1000, -1000), new InputState());
        activeDoors(level.getEntities())[0].components.door!.toggle(opener);
        expect(tileMap.tileAt(5, 0)).equal(FLOOR);

        chunks.unload(chunks.chunkAt(0, 0)!);
        chunks.load(chunkWithDoor(0));
        expect(activeDoors(level.getEntities())[0].components.door!.isOpen).equal(true);
        expect(tileMap.tileAt(5, 0)).equal(FLOOR);
    });
});
