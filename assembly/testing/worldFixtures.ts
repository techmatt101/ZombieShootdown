import { CHUNK_SHIFT, CHUNK_TILES, DOOR, FLOOR, LAST_TILE, ROCK, TILE_SIZE, WALL } from '../world/constants';
import { Chunk, chunkKey } from '../world/Chunk';
import { ChunkStreamer } from '../world/ChunkStreamer';

const TEST_SEED: i32 = 0;

let rowsInUse: string[] = [];

function tileOfSymbol(symbol: string): u8 {
    if (symbol === '#') return WALL;
    if (symbol === '.') return FLOOR;
    if (symbol === 'D') return DOOR;
    return ROCK;
}

function isFloorAt(tileX: i32, tileY: i32): bool {
    if (tileY < 0 || tileY >= rowsInUse.length) return false;
    const row = rowsInUse[tileY];
    if (tileX < 0 || tileX >= row.length) return false;
    return row.charAt(tileX) === '.';
}

function isCornerAt(vx: i32, vy: i32): bool {
    const topLeft = isFloorAt(vx - 1, vy - 1);
    const topRight = isFloorAt(vx, vy - 1);
    const bottomLeft = isFloorAt(vx - 1, vy);
    const bottomRight = isFloorAt(vx, vy);
    const floorCount = <i32>topLeft + <i32>topRight + <i32>bottomLeft + <i32>bottomRight;
    return floorCount === 1 || floorCount === 3 || (floorCount === 2 && topLeft === bottomRight);
}

function isSurroundedByFloorAt(tileX: i32, tileY: i32): bool {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (!isFloorAt(tileX + dx, tileY + dy)) return false;
        }
    }
    return true;
}

export function emptyChunk(cx: i32, cy: i32): Chunk {
    return new Chunk().placeAt(cx, cy);
}

export function chunksFromRows(rows: string[]): ChunkStreamer {
    rowsInUse = rows;
    const chunks = new Map<u64, Chunk>();
    const order: Chunk[] = [];
    for (let tileY = 0; tileY < rows.length; tileY++) {
        const row = rows[tileY];
        for (let tileX = 0; tileX < row.length; tileX++) {
            const cx = tileX >> CHUNK_SHIFT, cy = tileY >> CHUNK_SHIFT;
            const key = chunkKey(cx, cy);
            if (!chunks.has(key)) {
                const chunk = emptyChunk(cx, cy);
                chunks.set(key, chunk);
                order.push(chunk);
            }
            chunks.get(key).tiles[(tileX & LAST_TILE) + ((tileY & LAST_TILE) << CHUNK_SHIFT)] = tileOfSymbol(row.charAt(tileX));
        }
    }
    const streamer = new ChunkStreamer(TEST_SEED);
    for (let i = 0; i < order.length; i++) {
        const chunk = order[i];
        for (let y = 0; y <= LAST_TILE; y++) {
            for (let x = 0; x <= LAST_TILE; x++) {
                const tileX = chunk.cx * CHUNK_TILES + x, tileY = chunk.cy * CHUNK_TILES + y;
                if (isCornerAt(tileX, tileY)) chunk.addCorner(<f32>(<f64>tileX * TILE_SIZE), <f32>(<f64>tileY * TILE_SIZE));
                if (isSurroundedByFloorAt(tileX, tileY)) chunk.addOpenFloor(<f32>((<f64>tileX + 0.5) * TILE_SIZE), <f32>((<f64>tileY + 0.5) * TILE_SIZE));
            }
        }
        streamer.load(chunk);
    }
    return streamer;
}

export function generatedChunk(seed: i32, cx: i32, cy: i32): Chunk {
    return new Chunk().generate(seed, cx, cy);
}

export function generatedChunks(seed: i32, radiusInChunks: i32): ChunkStreamer {
    const streamer = new ChunkStreamer(seed);
    for (let cy = -radiusInChunks; cy <= radiusInChunks; cy++) {
        for (let cx = -radiusInChunks; cx <= radiusInChunks; cx++) {
            streamer.load(generatedChunk(seed, cx, cy));
        }
    }
    return streamer;
}

export function openRows(size: i32): string[] {
    const rows: string[] = [];
    for (let i = 0; i < size; i++) rows.push('.'.repeat(size));
    return rows;
}

export function openRoom(size: i32): string[] {
    const rows: string[] = [];
    rows.push('#'.repeat(size));
    for (let i = 1; i < size - 1; i++) rows.push(`#${'.'.repeat(size - 2)}#`);
    rows.push('#'.repeat(size));
    return rows;
}

export function tileCentre(tile: f64): f64 {
    return (tile + 0.5) * TILE_SIZE;
}
