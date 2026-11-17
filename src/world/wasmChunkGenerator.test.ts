import { describe, expect, it } from 'vitest';
import { CHUNK_TILES, tileIndex } from './constants';
import { TileType } from './TileType';
import { loadChunkTileGenerator } from './wasmChunkGenerator';

describe('wasm chunk tile generator', () => {
    it('generates the same tiles for the same seed and coordinates', async () => {
        const generate = await loadChunkTileGenerator();
        const first = Uint8Array.from(generate(1234, 5, -7).tiles);
        generate(1234, 100, 200);
        expect(Uint8Array.from(generate(1234, 5, -7).tiles)).toEqual(first);
    });

    it('generates different tiles for different seeds', async () => {
        const generate = await loadChunkTileGenerator();
        const first = Uint8Array.from(generate(1, 5, -7).tiles);
        expect(Uint8Array.from(generate(2, 5, -7).tiles)).not.toEqual(first);
    });

    it('only ever generates rock, wall, floor and door tiles, with floor to stand on in the spawn chunk', async () => {
        const generate = await loadChunkTileGenerator();
        const { tiles, floorRotations } = generate(77, 0, 0);
        let floors = 0;
        for (let i = 0; i < CHUNK_TILES * CHUNK_TILES; i++) {
            expect(tiles[i]).toBeLessThanOrEqual(TileType.DOOR);
            expect(floorRotations[i]).toBeLessThan(4);
            if (tiles[i] === TileType.FLOOR) floors++;
        }
        expect(floors).toBeGreaterThan(0);
        expect(tiles[tileIndex(0, 0)]).not.toBe(TileType.FLOOR);
    });
});
