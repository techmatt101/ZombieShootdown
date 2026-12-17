import { describe, expect, it } from 'vitest';
import { generateChunk } from './generateChunk';
import { doorTriples, golden, goldenChunks, goldenMismatches, GOLDEN_CHUNK_COUNT } from './testing/chunkGolden';
import type { ChunkArrays } from './testing/chunkGolden';

function generatedArrays(seed : number, cx : number, cy : number) : ChunkArrays {
    const chunk = generateChunk(seed, cx, cy);
    return { ...chunk, doorTriples: doorTriples(chunk.doors) };
}

describe('generation golden', () => {
    it('covers every chunk the golden holds', () => {
        expect(goldenChunks().length).toBe(GOLDEN_CHUNK_COUNT);
        expect(Object.keys(golden).length).toBe(GOLDEN_CHUNK_COUNT);
    });

    it('generates every golden chunk byte for byte as the AssemblyScript generator did', async () => {
        expect(await goldenMismatches(generatedArrays)).toEqual([]);
    });
});
