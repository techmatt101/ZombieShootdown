import { CHUNK_SHIFT, CHUNK_TILES, DOOR, FLOOR, LAST_TILE, ROCK, TILE_SIZE, WALL } from '../world/constants';
import { NO_CHUNK, addCorner, addOpenFloor, claimSlot, clearChunks, setChunkTile, slotAt } from '../world/chunks';
import { loadGeneratedChunk } from '../world/streaming';

let rowsInUse: string[] = [];

function tileOfSymbol(symbol: string): u8 {
    if (symbol === '#') return WALL;
    if (symbol === '.') return FLOOR;
    if (symbol === 'D') return DOOR;
    return ROCK;
}

function isFloorInRows(tileX: i32, tileY: i32): bool {
    if (tileY < 0 || tileY >= rowsInUse.length) return false;
    const row = rowsInUse[tileY];
    if (tileX < 0 || tileX >= row.length) return false;
    return row.charAt(tileX) === '.';
}

function isSurroundedByFloorInRows(tileX: i32, tileY: i32): bool {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (!isFloorInRows(tileX + dx, tileY + dy)) return false;
        }
    }
    return true;
}

function isCornerInRows(vx: i32, vy: i32): bool {
    const topLeft = isFloorInRows(vx - 1, vy - 1);
    const topRight = isFloorInRows(vx, vy - 1);
    const bottomLeft = isFloorInRows(vx - 1, vy);
    const bottomRight = isFloorInRows(vx, vy);
    const floorCount = <i32>topLeft + <i32>topRight + <i32>bottomLeft + <i32>bottomRight;
    const isDiagonalPair = floorCount === 2 && topLeft === bottomRight;
    return floorCount === 1 || floorCount === 3 || isDiagonalPair;
}

export function loadRows(rows: string[]): void {
    clearChunks();
    rowsInUse = rows;
    for (let tileY = 0; tileY < rows.length; tileY++) {
        const row = rows[tileY];
        for (let tileX = 0; tileX < row.length; tileX++) {
            const cx = tileX >> CHUNK_SHIFT, cy = tileY >> CHUNK_SHIFT;
            let slot = slotAt(cx, cy);
            if (slot === NO_CHUNK) {
                slot = claimSlot(cx, cy);
            }
            setChunkTile(slot, (tileX & LAST_TILE) + ((tileY & LAST_TILE) << CHUNK_SHIFT), tileOfSymbol(row.charAt(tileX)));
        }
    }
    const lastCy = (rows.length - 1) >> CHUNK_SHIFT;
    for (let cy = 0; cy <= lastCy; cy++) {
        for (let cx = 0; cx <= 64; cx++) {
            const slot = slotAt(cx, cy);
            if (slot === NO_CHUNK) continue;
            for (let y = 0; y <= LAST_TILE; y++) {
                for (let x = 0; x <= LAST_TILE; x++) {
                    const vx = cx * CHUNK_TILES + x, vy = cy * CHUNK_TILES + y;
                    if (isCornerInRows(vx, vy)) {
                        addCorner(slot, <f32>(<f64>vx * TILE_SIZE), <f32>(<f64>vy * TILE_SIZE));
                    }
                    if (isSurroundedByFloorInRows(vx, vy)) {
                        addOpenFloor(slot, <f32>((<f64>vx + 0.5) * TILE_SIZE), <f32>((<f64>vy + 0.5) * TILE_SIZE));
                    }
                }
            }
        }
    }
}

export function loadGenerated(seed: i32, radiusInChunks: i32): void {
    clearChunks();
    for (let cy = -radiusInChunks; cy <= radiusInChunks; cy++) {
        for (let cx = -radiusInChunks; cx <= radiusInChunks; cx++) {
            loadGeneratedChunk(seed, cx, cy);
        }
    }
}
