import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { CHUNK_SIZE } from '../world/constants';
import { releaseSlot, slotAt } from '../world/chunks';
import { loadGeneratedChunk } from '../world/streaming';
import { MEMORY_SIZE, clearMapMemory, collectRememberedInView, inViewSlots, memoryOf, rememberedChunkCount, restoreMemory, reveal, storeMemory } from './mapMemory';
import { loadGenerated } from '../testing/worlds';
import { polygonOf, seenPixels } from '../testing/shapes';

const SEED: i32 = 1234;
const MEMORY_PIXEL: f32 = <f32>(CHUNK_SIZE / <f64>MEMORY_SIZE);
const HALF_SCREEN_X: f64 = 600;
const HALF_SCREEN_Y: f64 = 300;

function freshWorld(): void {
    loadGenerated(SEED, 1);
    clearMapMemory();
}

function revealPolygon(values: f32[]): void {
    const points = polygonOf(values);
    reveal(points, points.length);
}

function inViewAround(x: f64, y: f64): i32 {
    return collectRememberedInView(x, y, HALF_SCREEN_X, HALF_SCREEN_Y);
}

describe('MapMemory', () => {
    test('remembers what was seen in each loaded chunk the view overlaps, at low resolution', () => {
        freshWorld();
        revealPolygon([600, 100, 800, 100, 700, 300]);
        expect(inViewAround(CHUNK_SIZE, CHUNK_SIZE / 2)).equal(2);
        const first = memoryOf(slotAt(0, 0))!;
        const second = memoryOf(slotAt(1, 0))!;
        expect(seenPixels(first.mask)).greaterThan(0);
        expect(seenPixels(second.mask)).greaterThan(0);
        expect(second.version).equal(1);
    });

    test('marks the pixels under the polygon', () => {
        freshWorld();
        revealPolygon([0, 0, MEMORY_PIXEL * 3, 0, MEMORY_PIXEL * 3, MEMORY_PIXEL * 2, 0, MEMORY_PIXEL * 2]);
        const mask = memoryOf(slotAt(0, 0))!.mask;
        expect(seenPixels(mask)).equal(6);
        expect(mask[2 + MEMORY_SIZE]).equal(255);
    });

    test('keeps adding to a chunk memory as the view moves around inside it', () => {
        freshWorld();
        revealPolygon([100, 100, 200, 100, 150, 200]);
        const memory = memoryOf(slotAt(0, 0))!;
        const seenAfterFirst = seenPixels(memory.mask);
        revealPolygon([300, 300, 400, 300, 350, 400]);
        expect(memoryOf(slotAt(0, 0)) === memory).equal(true);
        expect(memory.version).equal(2);
        expect(seenPixels(memory.mask)).greaterThan(seenAfterFirst);
        expect(rememberedChunkCount()).equal(1);
    });

    test('ignores chunks that are not loaded', () => {
        freshWorld();
        revealPolygon([5000, 5000, 5100, 5000, 5050, 5100]);
        expect(rememberedChunkCount()).equal(0);
    });

    test('lists only remembered chunks near the camera', () => {
        freshWorld();
        revealPolygon([100, 100, 200, 100, 150, 200]);
        expect(inViewAround(0, 0)).equal(1);
        expect(inViewSlots[0]).equal(slotAt(0, 0));
        expect(inViewAround(10000, 0)).equal(0);
    });

    test('keeps what was seen while a chunk is unloaded, and restores it when it streams back', () => {
        freshWorld();
        revealPolygon([100, 100, 200, 100, 150, 200]);
        const seen = memoryOf(slotAt(0, 0))!;

        const slot = slotAt(0, 0);
        storeMemory(slot);
        releaseSlot(slot);
        expect(rememberedChunkCount()).equal(1);
        expect(inViewAround(0, 0)).equal(0);

        const reloaded = loadGeneratedChunk(SEED, 0, 0);
        restoreMemory(reloaded);
        expect(memoryOf(reloaded) === seen).equal(true);
        expect(inViewAround(0, 0)).equal(1);
        expect(rememberedChunkCount()).equal(1);
    });

    test('keeps no memory for chunks that were never seen', () => {
        freshWorld();
        const slot = slotAt(1, 1);
        storeMemory(slot);
        releaseSlot(slot);
        restoreMemory(loadGeneratedChunk(SEED, 1, 1));
        expect(rememberedChunkCount()).equal(0);
    });
});
