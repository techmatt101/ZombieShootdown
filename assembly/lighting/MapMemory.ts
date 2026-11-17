import { CHUNK_SIZE } from '../world/constants';
import { Chunk, chunkIndexOf, chunkKey } from '../world/Chunk';
import { ChunkListener, ChunkStreamer } from '../world/ChunkStreamer';
import { Camera } from '../lib/Camera';
import { Vector } from '../lib/geometry/Vector';
import { fillPolygon } from './fillPolygon';
import { Polygon } from './Polygon';

const WORLD_PIXELS_PER_MEMORY_PIXEL: f64 = 7;
export const MEMORY_SIZE: i32 = <i32>(CHUNK_SIZE / WORLD_PIXELS_PER_MEMORY_PIXEL);
const HALF_CHUNK: f64 = CHUNK_SIZE / 2;

let nextMemoryId: i32 = 1;

export class RememberedChunk {
    id: i32 = nextMemoryId++;
    mask: StaticArray<u8> = new StaticArray<u8>(MEMORY_SIZE * MEMORY_SIZE);
    version: i32 = 0;

    constructor(public key: u64, public left: f64, public top: f64) {}
}

export class MapMemory extends ChunkListener {
    private chunks: ChunkStreamer;
    private live: Map<u64, RememberedChunk> = new Map<u64, RememberedChunk>();
    private stored: Map<u64, RememberedChunk> = new Map<u64, RememberedChunk>();
    private chunkCentre: Vector = new Vector();

    constructor(chunks: ChunkStreamer) {
        super();
        this.chunks = chunks;
        chunks.on(this);
    }

    get rememberedChunkCount(): i32 {
        return this.live.size + this.stored.size;
    }

    onChunkLoaded(chunk: Chunk): void {
        this.restore(chunk.key);
    }

    onChunkUnloaded(chunk: Chunk): void {
        if (!this.live.has(chunk.key)) return;
        this.stored.set(chunk.key, this.live.get(chunk.key));
        this.live.delete(chunk.key);
    }

    reveal(polygon: Polygon): void {
        if (polygon.floats < 6) return;
        const points = polygon.points;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < polygon.floats; i += 2) {
            const x = <f64>unchecked(points[i]), y = <f64>unchecked(points[i + 1]);
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
        }
        const lastCy = chunkIndexOf(maxY), lastCx = chunkIndexOf(maxX);
        for (let cy = chunkIndexOf(minY); cy <= lastCy; cy++) {
            for (let cx = chunkIndexOf(minX); cx <= lastCx; cx++) {
                if (this.chunks.chunkAt(cx, cy) === null) continue;
                const memory = this.memoryFor(cx, cy);
                fillPolygon(memory.mask, MEMORY_SIZE, polygon, memory.left, memory.top, WORLD_PIXELS_PER_MEMORY_PIXEL);
                memory.version++;
            }
        }
    }

    rememberedInView(camera: Camera, out: RememberedChunk[]): RememberedChunk[] {
        out.length = 0;
        const chunks = this.chunks.loaded();
        for (let i = 0; i < chunks.length; i++) {
            const key = unchecked(chunks[i]).key;
            if (!this.live.has(key)) continue;
            const memory = this.live.get(key);
            this.chunkCentre.set(memory.left + HALF_CHUNK, memory.top + HALF_CHUNK);
            if (camera.isInCurrentView(this.chunkCentre, HALF_CHUNK)) out.push(memory);
        }
        return out;
    }

    private memoryFor(cx: i32, cy: i32): RememberedChunk {
        const key = chunkKey(cx, cy);
        if (this.live.has(key)) return this.live.get(key);
        const restored = this.restore(key);
        if (restored !== null) return restored;
        const memory = new RememberedChunk(key, <f64>cx * CHUNK_SIZE, <f64>cy * CHUNK_SIZE);
        this.live.set(key, memory);
        return memory;
    }

    private restore(key: u64): RememberedChunk | null {
        if (!this.stored.has(key)) return null;
        const memory = this.stored.get(key);
        this.stored.delete(key);
        this.live.set(key, memory);
        return memory;
    }
}
