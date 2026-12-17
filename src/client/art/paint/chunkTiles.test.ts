import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHUNK_SIZE, CHUNK_TILES, tileIndex } from 'apparatus/contract/world/constants';
import { TileType } from 'apparatus/contract/world/TileType';
import { paintChunkColours, paintChunkNormals, type ChunkTiles } from './chunkTiles';
import { generateChunk } from '../../../sim/world/generateChunk';
import { FakeOffscreenCanvas } from '../../../testing/fakeCanvas';
import { fakeTileAtlas } from '../../../testing/worldFixtures';

beforeEach(() => {
    vi.stubGlobal('OffscreenCanvas', FakeOffscreenCanvas);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

function drawnFrom(canvas : OffscreenCanvas) {
    const calls = (canvas as unknown as FakeOffscreenCanvas).recording.calls;
    const sources : unknown[] = [];
    for (let i = 0; i < calls.length; i++) {
        if (calls[i].method === 'drawImage') sources.push(calls[i].args[0]);
    }
    return sources;
}

function generatedChunk() : ChunkTiles {
    return generateChunk(4, 0, 0);
}

function paintedBy(paint : (canvas : OffscreenCanvas, chunk : ChunkTiles, atlas : ReturnType<typeof fakeTileAtlas>) => void, chunk : ChunkTiles, atlas : ReturnType<typeof fakeTileAtlas>) {
    const canvas = new OffscreenCanvas(CHUNK_SIZE, CHUNK_SIZE);
    paint(canvas, chunk, atlas);
    return canvas;
}

function paintedTiles(chunk : ChunkTiles) {
    const tiles : number[] = [];
    for (let y = 0; y < CHUNK_TILES; y++) {
        for (let x = 0; x < CHUNK_TILES; x++) {
            if (chunk.tiles[tileIndex(x, y)] !== TileType.ROCK) tiles.push(tileIndex(x, y));
        }
    }
    return tiles;
}

describe('a chunk\'s floor', () => {
    it('paints every tile from the colour atlas', () => {
        const chunk = generatedChunk();
        const atlas = fakeTileAtlas();
        const sources = drawnFrom(paintedBy(paintChunkColours, chunk, atlas));
        expect(sources.length).toBe(paintedTiles(chunk).length);
        expect(new Set(sources)).toEqual(new Set([atlas.colours]));
    });

    it('paints a matching normal map, using normals turned the same way as each floor tile', () => {
        const chunk = generatedChunk();
        const atlas = fakeTileAtlas();
        const sources = drawnFrom(paintedBy(paintChunkNormals, chunk, atlas));
        const tiles = paintedTiles(chunk);
        expect(sources.length).toBe(tiles.length);

        const usedTurns = new Set<number>();
        for (let i = 0; i < tiles.length; i++) {
            const tile = chunk.tiles[tiles[i]];
            const isFloor = tile === TileType.FLOOR || tile === TileType.DOOR;
            const quarterTurns = isFloor ? chunk.floorRotations[tiles[i]] : 0;
            expect(sources[i]).toBe(atlas.turnedNormals[quarterTurns]);
            usedTurns.add(quarterTurns);
        }
        expect(usedTurns.size).toBe(4);
    });
});
