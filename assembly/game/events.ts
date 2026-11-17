export const EVENT_CHUNK_LOADED: i32 = 1;
export const EVENT_CHUNK_UNLOADED: i32 = 2;
export const EVENT_GAME_OVER: i32 = 3;
export const EVENT_WAVE_STARTED: i32 = 4;

export const INTS_PER_EVENT: i32 = 4;
const MAX_EVENTS: i32 = 2048;

export const events = new StaticArray<i32>(MAX_EVENTS * INTS_PER_EVENT);
let eventCount: i32 = 0;

export function pendingEventCount(): i32 {
    return eventCount;
}

export function pushEvent(type: i32, a: i32, b: i32, c: i32): void {
    if (eventCount === MAX_EVENTS) return;
    const offset = eventCount * INTS_PER_EVENT;
    unchecked(events[offset] = type);
    unchecked(events[offset + 1] = a);
    unchecked(events[offset + 2] = b);
    unchecked(events[offset + 3] = c);
    eventCount++;
}

export function clearEvents(): void {
    eventCount = 0;
}
