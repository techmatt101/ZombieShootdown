import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { WallLightSpawner } from './WallLightSpawner';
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
const CLOSE: f64 = 0.005;

function levelOn(chunks: ChunkStreamer): TopDownLevel {
    return new TopDownLevel(chunks, new TileMap(chunks), new Camera(SCREEN_CENTRE_X, SCREEN_CENTRE_Y), new Systems());
}

function chunkWithWallLights(cx: i32, wallLights: f64[]): Chunk {
    const chunk = generatedChunk(3, cx, 0);
    for (let i = 0; i < wallLights.length; i++) {
        chunk.wallLightSpawns[i] = <f32>wallLights[i];
    }
    chunk.wallLightSpawnFloats = wallLights.length;
    return chunk;
}

function wallLights(entities: Entity[]): i32 {
    let count = 0;
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === EntityKind.WALL_LIGHT) count++;
    }
    return count;
}

function mountedLights(entities: Entity[]): Entity[] {
    const mounted: Entity[] = [];
    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.kind === EntityKind.WALL_LIGHT && entity.active) mounted.push(entity);
    }
    return mounted;
}

describe('WallLightSpawner', () => {
    test('mounts a wall light at every spawn in loaded chunks, facing the right way, and takes them down on unload', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new WallLightSpawner(level);
        chunks.load(chunkWithWallLights(0, [100, 120, Math.PI / 2, 0.1, 300, 320, 0, 0.1]));
        chunks.load(chunkWithWallLights(1, [800, 120, Math.PI, 0.7]));
        const mounted = mountedLights(level.getEntities());
        expect(mounted.length).equal(3);
        expect(mounted[0].pos.x).equal(100);
        expect(mounted[0].pos.y).equal(120);
        expect(mounted[0].pos.direction).closeTo(Math.PI / 2, CLOSE);
        expect(mounted[1].pos.x).equal(300);
        expect(mounted[1].pos.y).equal(320);
        expect(mounted[1].pos.direction).equal(0);
        expect(mounted[2].pos.x).equal(800);
        expect(mounted[2].pos.y).equal(120);
        expect(mounted[2].pos.direction).closeTo(Math.PI, CLOSE);
        chunks.unload(chunks.chunkAt(0, 0)!);
        expect(mountedLights(level.getEntities()).length).equal(1);
    });

    test('remembers which wall lights were shot out when their chunk streams back', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new WallLightSpawner(level);
        const chunk = chunks.load(chunkWithWallLights(0, [100, 120, 0, 0.1, 200, 120, 0, 0.1]))!;
        mountedLights(level.getEntities())[1].components.lamp!.break();

        chunks.unload(chunks.chunkAt(0, 0)!);
        chunks.load(chunk);

        const restored = mountedLights(level.getEntities());
        const brokenAt: f64[] = [];
        for (let i = 0; i < restored.length; i++) {
            if (restored[i].components.lamp!.isBroken) brokenAt.push(restored[i].pos.x);
        }
        expect(brokenAt.length).equal(1);
        expect(brokenAt[0]).equal(200);
    });

    test('reuses wall lights from chunks that unloaded', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new WallLightSpawner(level);
        chunks.load(chunkWithWallLights(0, [100, 120, 0, 0.1, 140, 120, 0, 0.1]));
        chunks.unload(chunks.chunkAt(0, 0)!);
        chunks.load(chunkWithWallLights(5, [3500, 120, 0, 0.9]));
        expect(wallLights(level.getEntities())).equal(2);
        expect(mountedLights(level.getEntities()).length).equal(1);
    });

    test('lights nothing in a chunk with no wall lights', () => {
        const chunks = new ChunkStreamer(TEST_SEED);
        const level = levelOn(chunks);
        new WallLightSpawner(level);
        chunks.load(chunkWithWallLights(0, []));
        expect(mountedLights(level.getEntities()).length).equal(0);
    });
});
