import { describe, expect, it } from 'vitest';
import { generateChunk } from './generateChunk';
import { generateChunkWithoutAllocation } from './generateChunkWithoutAllocation';
import { createRandom, randomInt } from './random';

const SEEDS = [0, 1, 1234, 2 ** 31 - 1, 2 ** 31, 2 ** 32 - 1, 987654321, 3141592653];
const CHUNKS_PER_SEED = 1500;
const COORD_RANGE = 100_000;

function sampleCoords(seed : number) {
    const random = createRandom(seed ^ 0x5eed);
    const coords : Array<[number, number]> = [];
    for (let cy = -3; cy <= 3; cy++) {
        for (let cx = -3; cx <= 3; cx++) {
            coords.push([cx, cy]);
        }
    }
    while (coords.length < CHUNKS_PER_SEED) {
        coords.push([randomInt(random, -COORD_RANGE, COORD_RANGE), randomInt(random, -COORD_RANGE, COORD_RANGE)]);
    }
    return coords;
}

describe('generateChunkWithoutAllocation', () => {
    it('generates exactly the same chunks as generateChunk', () => {
        for (let s = 0; s < SEEDS.length; s++) {
            const coords = sampleCoords(SEEDS[s]);
            for (let i = 0; i < coords.length; i++) {
                const [cx, cy] = coords[i];
                expect(generateChunkWithoutAllocation(SEEDS[s], cx, cy), `seed ${SEEDS[s]} chunk ${cx},${cy}`).toEqual(generateChunk(SEEDS[s], cx, cy));
            }
        }
    });

    it('returns copies the caller can keep after the next chunk', () => {
        const first = generateChunkWithoutAllocation(42, 7, -3);
        const tilesBefore = Uint8Array.from(first.tiles);
        generateChunkWithoutAllocation(42, 8, -3);
        expect(first.tiles).toEqual(tilesBefore);
    });
});
