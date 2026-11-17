import { Chunk, chunkIndexOf, chunkKey } from './Chunk';
import { Vector } from '../lib/geometry/Vector';

export const MAX_CHUNKS: i32 = 192;
const LOAD_MARGIN_CHUNKS: i32 = 1;
const UNLOAD_MARGIN_CHUNKS: i32 = 2;
export const LOADS_PER_UPDATE: i32 = 6;
const UNLIMITED: i32 = 1 << 30;

export abstract class ChunkListener {
    onChunkLoaded(chunk: Chunk): void {}
    onChunkUnloaded(chunk: Chunk): void {}
}

class ChunkRange {
    minCx: i32 = 0;
    maxCx: i32 = 0;
    minCy: i32 = 0;
    maxCy: i32 = 0;

    around(focus: Vector, halfWidth: f64, halfHeight: f64, margin: i32): ChunkRange {
        this.minCx = chunkIndexOf(focus.x - halfWidth) - margin;
        this.maxCx = chunkIndexOf(focus.x + halfWidth) + margin;
        this.minCy = chunkIndexOf(focus.y - halfHeight) - margin;
        this.maxCy = chunkIndexOf(focus.y + halfHeight) + margin;
        return this;
    }

    contains(cx: i32, cy: i32): bool {
        return cx >= this.minCx && cx <= this.maxCx && cy >= this.minCy && cy <= this.maxCy;
    }
}

export class ChunkStreamer {
    seed: i32;
    version: i32 = 0;
    private chunks: Map<u64, Chunk> = new Map<u64, Chunk>();
    private chunkList: Chunk[] = [];
    private spareChunks: Chunk[] = [];
    private freeSlots: i32[] = [];
    private listeners: ChunkListener[] = [];
    private kept: ChunkRange = new ChunkRange();
    private wanted: ChunkRange = new ChunkRange();
    private missingCx: i32[] = [];
    private missingCy: i32[] = [];
    private missingDistance: f64[] = [];

    constructor(seed: i32) {
        this.seed = seed;
        for (let slot = MAX_CHUNKS - 1; slot >= 0; slot--) {
            this.freeSlots.push(slot);
        }
    }

    get loadedCount(): i32 {
        return this.chunkList.length;
    }

    loaded(): Chunk[] {
        return this.chunkList;
    }

    on(listener: ChunkListener): void {
        this.listeners.push(listener);
    }

    chunkAt(cx: i32, cy: i32): Chunk | null {
        const key = chunkKey(cx, cy);
        return this.chunks.has(key) ? this.chunks.get(key) : null;
    }

    update(focus: Vector, halfWidth: f64, halfHeight: f64): void {
        this.stream(focus, halfWidth, halfHeight, LOADS_PER_UPDATE);
    }

    loadAllAround(focus: Vector, halfWidth: f64, halfHeight: f64): void {
        this.stream(focus, halfWidth, halfHeight, UNLIMITED);
    }

    load(chunk: Chunk): Chunk | null {
        if (this.freeSlots.length === 0 || this.chunks.has(chunk.key)) return null;
        chunk.slot = this.freeSlots.pop();
        chunk.listIndex = this.chunkList.length;
        this.chunks.set(chunk.key, chunk);
        this.chunkList.push(chunk);
        this.version++;
        const listeners = this.listeners;
        for (let i = 0; i < listeners.length; i++) {
            unchecked(listeners[i]).onChunkLoaded(chunk);
        }
        return chunk;
    }

    unload(chunk: Chunk): void {
        this.chunks.delete(chunk.key);
        const last = this.chunkList.pop();
        if (last !== chunk) {
            unchecked(this.chunkList[chunk.listIndex] = last);
            last.listIndex = chunk.listIndex;
        }
        this.version++;
        const listeners = this.listeners;
        for (let i = 0; i < listeners.length; i++) {
            unchecked(listeners[i]).onChunkUnloaded(chunk);
        }
        this.freeSlots.push(chunk.slot);
        this.spareChunks.push(chunk);
    }

    private stream(focus: Vector, halfWidth: f64, halfHeight: f64, maxLoads: i32): void {
        const kept = this.kept.around(focus, halfWidth, halfHeight, UNLOAD_MARGIN_CHUNKS);
        const chunkList = this.chunkList;
        for (let i = chunkList.length - 1; i >= 0; i--) {
            const chunk = unchecked(chunkList[i]);
            if (!kept.contains(chunk.cx, chunk.cy)) {
                this.unload(chunk);
            }
        }
        const missing = this.findMissing(focus, halfWidth, halfHeight);
        const loads = min(missing, maxLoads);
        for (let i = 0; i < loads; i++) {
            this.load(this.spareChunk().generate(this.seed, unchecked(this.missingCx[i]), unchecked(this.missingCy[i])));
        }
    }

    private spareChunk(): Chunk {
        return this.spareChunks.length > 0 ? this.spareChunks.pop() : new Chunk();
    }

    private findMissing(focus: Vector, halfWidth: f64, halfHeight: f64): i32 {
        const wanted = this.wanted.around(focus, halfWidth, halfHeight, LOAD_MARGIN_CHUNKS);
        const centreCx = chunkIndexOf(focus.x), centreCy = chunkIndexOf(focus.y);
        this.missingCx.length = 0;
        this.missingCy.length = 0;
        this.missingDistance.length = 0;
        for (let cy = wanted.minCy; cy <= wanted.maxCy; cy++) {
            for (let cx = wanted.minCx; cx <= wanted.maxCx; cx++) {
                if (this.chunks.has(chunkKey(cx, cy))) continue;
                this.insertNearestFirst(cx, cy, Math.hypot(<f64>(cx - centreCx), <f64>(cy - centreCy)));
            }
        }
        return this.missingCx.length;
    }

    private insertNearestFirst(cx: i32, cy: i32, distance: f64): void {
        this.missingCx.push(cx);
        this.missingCy.push(cy);
        this.missingDistance.push(distance);
        let at = this.missingCx.length - 1;
        while (at > 0 && unchecked(this.missingDistance[at - 1]) > distance) {
            unchecked(this.missingDistance[at] = this.missingDistance[at - 1]);
            unchecked(this.missingCx[at] = this.missingCx[at - 1]);
            unchecked(this.missingCy[at] = this.missingCy[at - 1]);
            at--;
        }
        unchecked(this.missingDistance[at] = distance);
        unchecked(this.missingCx[at] = cx);
        unchecked(this.missingCy[at] = cy);
    }
}
