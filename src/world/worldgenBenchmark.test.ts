import { describe, expect, it } from 'vitest';
import { generateChunk } from './generateChunk';
import { generateChunkWithoutAllocation } from './generateChunkWithoutAllocation';
import { loadWasmChunkGenerator, type ChunkGenerator } from './wasmChunkGenerator';

const SEED = 1234;
const GRID = 20;
const WARM_UP_ROUNDS = 20;
const TIMED_ROUNDS = 60;

function generateGrid(generator : ChunkGenerator, originX : number) {
    let tileSum = 0;
    for (let cy = 0; cy < GRID; cy++) {
        for (let cx = 0; cx < GRID; cx++) {
            tileSum += generator(SEED, originX + cx, cy).tiles[0];
        }
    }
    return tileSum;
}

function median(values : number[]) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
}

describe.runIf(import.meta.env.VITE_BENCH)('worldgen benchmark', () => {
    it('times the TypeScript generators against AssemblyScript wasm', async () => {
        const generators : Array<[string, ChunkGenerator]> = [
            ['TypeScript', generateChunk],
            ['TypeScript no allocation', generateChunkWithoutAllocation],
            ['AssemblyScript wasm', await loadWasmChunkGenerator()],
        ];
        const timings = new Map<string, number[]>(generators.map(([name]) => [name, []]));
        for (let round = 0; round < WARM_UP_ROUNDS + TIMED_ROUNDS; round++) {
            for (let g = 0; g < generators.length; g++) {
                const [name, generator] = generators[(round + g) % generators.length];
                const start = performance.now();
                expect(generateGrid(generator, round * GRID)).toBeGreaterThanOrEqual(0);
                if (round >= WARM_UP_ROUNDS) timings.get(name)!.push(performance.now() - start);
            }
        }
        const chunks = GRID * GRID;
        for (const [name, times] of timings) {
            console.log(`${name.padEnd(26)} ${(median(times) / chunks * 1000).toFixed(1)} µs/chunk (median of ${times.length} rounds of ${chunks} chunks)`);
        }
    });
});
