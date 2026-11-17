import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { MEMORY_SIZE, MapMemory, RememberedChunk } from './MapMemory';
import { Polygon } from './Polygon';
import { Camera } from '../lib/Camera';
import { Vector } from '../lib/geometry/Vector';
import { generatedChunks } from '../testing/worldFixtures';
import { seenPixels } from '../testing/shapes';
import { chunkKey } from '../world/Chunk';
import { CHUNK_SIZE } from '../world/constants';

const SEED: i32 = 1234;
const MEMORY_PIXEL: f32 = <f32>(CHUNK_SIZE / <f64>MEMORY_SIZE);
const SEEN: u8 = 255;

function cameraOn(x: f64, y: f64): Camera {
    const camera = new Camera(600, 300);
    camera.setTarget(new Vector(x, y));
    camera.jumpToTarget();
    return camera;
}

function inView(memory: MapMemory): RememberedChunk[] {
    return inViewOf(memory, cameraOn(0, 0));
}

function inViewOf(memory: MapMemory, camera: Camera): RememberedChunk[] {
    const out: RememberedChunk[] = [];
    memory.rememberedInView(camera, out);
    return out;
}

function acrossFirstTwoChunks(): Polygon {
    return Polygon.of([600, 100, 800, 100, 700, 300]);
}

function insideFirstChunk(): Polygon {
    return Polygon.of([100, 100, 200, 100, 150, 200]);
}

function keysOf(chunks: RememberedChunk[]): u64[] {
    const keys: u64[] = [];
    for (let i = 0; i < chunks.length; i++) keys.push(chunks[i].key);
    keys.sort();
    return keys;
}

function chunkWithKey(chunks: RememberedChunk[], key: u64): RememberedChunk | null {
    for (let i = 0; i < chunks.length; i++) {
        if (chunks[i].key === key) return chunks[i];
    }
    return null;
}

describe('MapMemory', () => {
    test('remembers what was seen in each loaded chunk the view overlaps, at low resolution', () => {
        const memory = new MapMemory(generatedChunks(SEED, 1));
        memory.reveal(acrossFirstTwoChunks());
        const remembered = inViewOf(memory, cameraOn(CHUNK_SIZE, CHUNK_SIZE / 2));
        const expectedKeys: u64[] = [chunkKey(0, 0), chunkKey(1, 0)];
        expectedKeys.sort();
        expect(keysOf(remembered)).equal(expectedKeys);
        for (let i = 0; i < remembered.length; i++) {
            expect(seenPixels(remembered[i].mask)).greaterThan(0);
        }
        const second = chunkWithKey(remembered, chunkKey(1, 0));
        expect(second).notNull();
        expect(second!.left).equal(CHUNK_SIZE);
        expect(second!.top).equal(0);
        expect(second!.version).equal(1);
    });

    test('marks the pixels under the polygon', () => {
        const memory = new MapMemory(generatedChunks(SEED, 1));
        const square = Polygon.of([0, 0, MEMORY_PIXEL * 3, 0, MEMORY_PIXEL * 3, MEMORY_PIXEL * 2, 0, MEMORY_PIXEL * 2]);
        memory.reveal(square);
        const mask = inView(memory)[0].mask;
        expect(seenPixels(mask)).equal(6);
        expect(mask[2 + MEMORY_SIZE]).equal(SEEN);
    });

    test('keeps adding to a chunk memory as the view moves around inside it', () => {
        const memory = new MapMemory(generatedChunks(SEED, 1));
        memory.reveal(insideFirstChunk());
        const first = inView(memory)[0];
        const seenAfterFirst = seenPixels(first.mask);
        memory.reveal(Polygon.of([300, 300, 400, 300, 350, 400]));
        const second = inView(memory)[0];
        expect(second === first).equal(true);
        expect(second.version).equal(2);
        expect(seenPixels(second.mask)).greaterThan(seenAfterFirst);
        expect(memory.rememberedChunkCount).equal(1);
    });

    test('ignores chunks that are not loaded', () => {
        const memory = new MapMemory(generatedChunks(SEED, 1));
        memory.reveal(Polygon.of([5000, 5000, 5100, 5000, 5050, 5100]));
        expect(memory.rememberedChunkCount).equal(0);
    });

    test('lists only remembered chunks near the camera', () => {
        const memory = new MapMemory(generatedChunks(SEED, 1));
        memory.reveal(insideFirstChunk());
        expect(inView(memory).length).equal(1);
        expect(inViewOf(memory, cameraOn(10000, 0)).length).equal(0);
    });

    test('keeps what was seen while a chunk is unloaded, and restores it when it streams back', () => {
        const chunks = generatedChunks(SEED, 1);
        const memory = new MapMemory(chunks);
        memory.reveal(insideFirstChunk());
        const seen = inView(memory)[0];

        const chunk = chunks.chunkAt(0, 0)!;
        chunks.unload(chunk);
        expect(memory.rememberedChunkCount).equal(1);
        expect(inView(memory).length).equal(0);

        chunks.load(chunk);
        const restored = inView(memory);
        expect(restored.length).equal(1);
        expect(restored[0] === seen).equal(true);
        expect(memory.rememberedChunkCount).equal(1);
    });

    test('keeps no memory for chunks that were never seen', () => {
        const chunks = generatedChunks(SEED, 1);
        const memory = new MapMemory(chunks);
        chunks.unload(chunks.chunkAt(1, 1)!);
        chunks.load(chunks.chunkAt(0, 0)!);
        expect(memory.rememberedChunkCount).equal(0);
    });
});
