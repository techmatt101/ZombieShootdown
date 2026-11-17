import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { CHUNK_SIZE } from './constants';
import { NO_CHUNK, clearChunks, loadedChunkCount, releaseSlot, slotAt } from './chunks';
import { collectChunksToLoad, collectChunksToUnload, loadCx, loadCy, loadGeneratedChunk, unloadList } from './streaming';
import { tileAt } from './tileMap';
import { generateChunk, tiles } from './generateChunk';

const HALF_VIEW: f64 = CHUNK_SIZE / 2;

function loadAllAround(x: f64, y: f64): void {
    const count = collectChunksToLoad(x, y, HALF_VIEW, HALF_VIEW);
    for (let i = 0; i < count; i++) {
        loadGeneratedChunk(5, loadCx[i], loadCy[i]);
    }
}

describe('streaming', () => {
    test('asks for every missing chunk around the focus, nearest first', () => {
        clearChunks();
        const count = collectChunksToLoad(HALF_VIEW, HALF_VIEW, HALF_VIEW, HALF_VIEW);
        expect(count).equal(16);
        expect(loadCx[0]).equal(0);
        expect(loadCy[0]).equal(0);
        expect(loadCx[count - 1] === -1 || loadCx[count - 1] === 2).equal(true);
    });

    test('asks only for chunks that are not loaded yet', () => {
        clearChunks();
        loadAllAround(HALF_VIEW, HALF_VIEW);
        expect(collectChunksToLoad(HALF_VIEW, HALF_VIEW, HALF_VIEW, HALF_VIEW)).equal(0);
        expect(collectChunksToLoad(HALF_VIEW + CHUNK_SIZE, HALF_VIEW, HALF_VIEW, HALF_VIEW)).equal(4);
    });

    test('lets go of chunks beyond the unload margin only', () => {
        clearChunks();
        loadAllAround(HALF_VIEW, HALF_VIEW);
        expect(collectChunksToUnload(HALF_VIEW + CHUNK_SIZE, HALF_VIEW, HALF_VIEW, HALF_VIEW)).equal(0);
        const count = collectChunksToUnload(HALF_VIEW + CHUNK_SIZE * 4, HALF_VIEW, HALF_VIEW, HALF_VIEW);
        expect(count).equal(12);
        for (let i = 0; i < count; i++) {
            releaseSlot(unloadList[i]);
        }
        expect(loadedChunkCount()).equal(4);
        expect(slotAt(2, 0)).notEqual(NO_CHUNK);
        expect(slotAt(-1, 0)).equal(NO_CHUNK);
    });

    test('loads the generated tiles into the chunk table', () => {
        clearChunks();
        loadGeneratedChunk(5, 2, -3);
        generateChunk(5, 2, -3);
        for (let y = 0; y < 16; y++) {
            for (let x = 0; x < 16; x++) {
                expect(tileAt(32 + x, -48 + y)).equal(tiles[x + y * 16]);
            }
        }
    });
});
