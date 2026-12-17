import { CHUNK_EVENT_STRIDE, ChunkEventLog } from 'apparatus/contract/world/chunkEvents';

export const MOST_CHUNK_EVENTS_TAKEN : i32 = 1024;

export class ZsChunkEventsOut {
    numbers : Float64Array = new Float64Array(MOST_CHUNK_EVENTS_TAKEN * i32(CHUNK_EVENT_STRIDE));
    count : i32 = 0;

    take(log : ChunkEventLog) : i32 {
        const entries = log.entries;
        const stride = i32(CHUNK_EVENT_STRIDE);
        const available = i32(entries.length / stride);
        const taken = available < MOST_CHUNK_EVENTS_TAKEN ? available : MOST_CHUNK_EVENTS_TAKEN;
        const numbers = this.numbers;
        const takenNumbers = taken * stride;
        for (let i = 0; i < takenNumbers; i++) numbers[i] = entries[i];
        const left = entries.length - takenNumbers;
        for (let i = 0; i < left; i++) entries[i] = entries[i + takenNumbers];
        entries.length = left;
        this.count = taken;
        return taken;
    }
}
