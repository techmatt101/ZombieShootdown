import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { LampSpawner } from './LampSpawner';
import { Entity, EntityKind } from '../Entity';
import { TopDownLevel } from './TopDownLevel';
import { Systems } from '../systems/System';
import { Camera } from '../../lib/Camera';
import { generatedChunk } from '../../testing/worldFixtures';
import { Chunk } from '../../world/Chunk';
import { ChunkStreamer } from '../../world/ChunkStreamer';
import { TileMap } from '../../world/TileMap';

const TEST_SEED: i32 = 0;
const SCREEN_CENTRE_X: f64 = 600;
const SCREEN_CENTRE_Y: f64 = 300;

function levelOn(chunks: ChunkStreamer): TopDownLevel {
    return new TopDownLevel(chunks, new TileMap(chunks), new Camera(SCREEN_CENTRE_X, SCREEN_CENTRE_Y), new Systems());
}

function chunkWithLamps(cx: i32, lamps: f64[]): Chunk {
    const chunk = generatedChunk(3, cx, 0);
    for (let i = 0; i < lamps.length; i++) {
        chunk.lampSpawns[i] = <f32>lamps[i];
    }
    chunk.lampSpawnFloats = lamps.length;
    return chunk;
}

function lamps(entities: Entity[]): i32 {
    let count = 0;
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === EntityKind.LAMP) count++;
    }
    return count;
}

function activeLamps(entities: Entity[]): Entity[] {
    const active: Entity[] = [];
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.kind === EntityKind.LAMP && entity.active) active.push(entity);
    }
    return active;
}

describe('LampSpawner', () => {
    test('lights a lamp at every lamp spawn in loaded chunks and puts them away on unload', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new LampSpawner(level);
        chunks.load(chunkWithLamps(0, [100, 120, 0.1, 300, 320, 0.9]));
        chunks.load(chunkWithLamps(1, [800, 120, 0.5]));
        const lit = activeLamps(level.getEntities());
        expect(lit.length).equal(3);
        expect(lit[0].pos.x).equal(100);
        expect(lit[0].pos.y).equal(120);
        expect(lit[1].pos.x).equal(300);
        expect(lit[1].pos.y).equal(320);
        expect(lit[2].pos.x).equal(800);
        expect(lit[2].pos.y).equal(120);
        chunks.unload(chunks.chunkAt(0, 0)!);
        expect(activeLamps(level.getEntities()).length).equal(1);
    });

    test('remembers where a lamp was pushed and whether it was broken when its chunk streams back', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new LampSpawner(level);
        const chunk = chunks.load(chunkWithLamps(0, [100, 120, 0.1]))!;
        const lamp = activeLamps(level.getEntities())[0];
        lamp.pos.set(150, 160);
        lamp.components.lamp!.break();

        chunks.unload(chunks.chunkAt(0, 0)!);
        chunks.load(chunk);

        const restored = activeLamps(level.getEntities())[0];
        expect(restored.pos.x).equal(150);
        expect(restored.pos.y).equal(160);
        expect(restored.components.lamp!.isBroken).equal(true);
    });

    test('reuses lamps from chunks that unloaded', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new LampSpawner(level);
        chunks.load(chunkWithLamps(0, [100, 120, 0.1]));
        chunks.unload(chunks.chunkAt(0, 0)!);
        chunks.load(chunkWithLamps(1, [800, 120, 0.5]));
        expect(lamps(level.getEntities())).equal(1);
    });
});
