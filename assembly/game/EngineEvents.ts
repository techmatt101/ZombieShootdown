import { Chunk } from '../world/Chunk';
import { ChunkListener } from '../world/ChunkStreamer';

export enum EngineEvent {
    CHUNK_LOADED = 1,
    CHUNK_UNLOADED = 2,
    GAME_OVER = 3,
    WAVE_STARTED = 4,
}

export const INTS_PER_EVENT: i32 = 4;
const MAX_EVENTS: i32 = 2048;

export class EngineEvents extends ChunkListener {
    data: StaticArray<i32> = new StaticArray<i32>(MAX_EVENTS * INTS_PER_EVENT);
    count: i32 = 0;

    push(type: EngineEvent, a: i32, b: i32, c: i32): void {
        if (this.count === MAX_EVENTS) return;
        const offset = this.count * INTS_PER_EVENT;
        unchecked(this.data[offset] = type);
        unchecked(this.data[offset + 1] = a);
        unchecked(this.data[offset + 2] = b);
        unchecked(this.data[offset + 3] = c);
        this.count++;
    }

    clear(): void {
        this.count = 0;
    }

    onChunkLoaded(chunk: Chunk): void {
        this.push(EngineEvent.CHUNK_LOADED, chunk.slot, chunk.cx, chunk.cy);
    }

    onChunkUnloaded(chunk: Chunk): void {
        this.push(EngineEvent.CHUNK_UNLOADED, chunk.slot, chunk.cx, chunk.cy);
    }
}
