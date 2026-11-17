import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Chunk } from './Chunk';
import { ChunkListener, ChunkStreamer, LOADS_PER_UPDATE } from './ChunkStreamer';
import { CHUNK_SIZE, TILE_COUNT } from './constants';
import { Vector } from '../lib/geometry/Vector';
import { generatedChunk } from '../testing/worldFixtures';

const SEED: i32 = 9;
const HALF_SCREEN_WIDTH: f64 = 600;
const HALF_SCREEN_HEIGHT: f64 = 300;
const FAR_AWAY_CHUNKS: f64 = 50;

class RecordingListener extends ChunkListener {
    loaded: Chunk[] = [];
    unloadedKeys: u64[] = [];

    onChunkLoaded(chunk: Chunk): void {
        this.loaded.push(chunk);
    }

    onChunkUnloaded(chunk: Chunk): void {
        this.unloadedKeys.push(chunk.key);
    }
}

function loadedAroundOrigin(listener: RecordingListener): ChunkStreamer {
    const streamer = new ChunkStreamer(SEED);
    streamer.on(listener);
    streamer.loadAllAround(new Vector(0, 0), HALF_SCREEN_WIDTH, HALF_SCREEN_HEIGHT);
    return streamer;
}

function hasSameTiles(a: Chunk, b: Chunk): bool {
    for (let i = 0; i < TILE_COUNT; i++) {
        if (a.tiles[i] !== b.tiles[i]) return false;
    }
    return true;
}

function slotsAreDistinct(chunks: Chunk[]): bool {
    for (let i = 0; i < chunks.length; i++) {
        for (let j = i + 1; j < chunks.length; j++) {
            if (chunks[i].slot === chunks[j].slot) return false;
        }
    }
    return true;
}

describe('ChunkStreamer', () => {
    test('limits loads per update and loads the nearest chunks first', () => {
        const streamer = new ChunkStreamer(SEED);
        const listener = new RecordingListener();
        streamer.on(listener);
        streamer.update(new Vector(CHUNK_SIZE / 2, CHUNK_SIZE / 2), HALF_SCREEN_WIDTH, HALF_SCREEN_HEIGHT);
        expect(listener.loaded.length).equal(LOADS_PER_UPDATE);
        expect(streamer.loadedCount).equal(LOADS_PER_UPDATE);
        const first = listener.loaded[0];
        expect([first.cx, first.cy]).equal([0, 0]);
        expect(hasSameTiles(first, generatedChunk(SEED, 0, 0))).equal(true);
    });

    test('loads every chunk around the focus and announces each one', () => {
        const listener = new RecordingListener();
        const streamer = loadedAroundOrigin(listener);
        expect(streamer.loadedCount).equal(listener.loaded.length);
        expect(streamer.chunkAt(0, 0)).notNull();
        expect(streamer.chunkAt(-1, -1)).notNull();
        expect(slotsAreDistinct(streamer.loaded())).equal(true);
        const versionBefore = streamer.version;
        streamer.update(new Vector(0, 0), HALF_SCREEN_WIDTH, HALF_SCREEN_HEIGHT);
        expect(streamer.version).equal(versionBefore);
        expect(listener.loaded.length).equal(streamer.loadedCount);
    });

    test('unloads chunks far from the focus', () => {
        const listener = new RecordingListener();
        const streamer = loadedAroundOrigin(listener);
        const versionBefore = streamer.version;

        streamer.update(new Vector(CHUNK_SIZE * FAR_AWAY_CHUNKS, 0), HALF_SCREEN_WIDTH, HALF_SCREEN_HEIGHT);
        expect(streamer.chunkAt(0, 0)).isNull();
        expect(listener.unloadedKeys.length).greaterThan(0);
        expect(streamer.version).greaterThan(versionBefore);
        const chunks = streamer.loaded();
        for (let i = 0; i < chunks.length; i++) {
            expect(chunks[i].listIndex).equal(i);
        }
        expect(slotsAreDistinct(chunks)).equal(true);
    });

    test('knows which chunk a world position falls in', () => {
        const chunk = generatedChunk(1, 2, -1);
        expect(chunk.contains(new Vector(CHUNK_SIZE * 2 + 1, -1))).equal(true);
        expect(chunk.contains(new Vector(CHUNK_SIZE * 3, -1))).equal(false);
    });
});
