import { CHUNK_SHIFT, CHUNK_SIZE, FLOOR, LAST_TILE, ROCK, TILE_SIZE, tileOf } from './constants';
import { Chunk, chunkIndexOf } from './Chunk';
import { ChunkListener, ChunkStreamer } from './ChunkStreamer';
import { Random } from './random';
import { Vector } from '../lib/geometry/Vector';

export class TileMap extends ChunkListener {
    chunks: ChunkStreamer;
    private cachedChunk: Chunk | null = null;
    private edits: i32 = 0;
    private nearby: Chunk[] = [];

    constructor(chunks: ChunkStreamer) {
        super();
        this.chunks = chunks;
        chunks.on(this);
    }

    get version(): i32 {
        return this.chunks.version + this.edits;
    }

    onChunkUnloaded(chunk: Chunk): void {
        if (this.cachedChunk === chunk) {
            this.cachedChunk = null;
        }
    }

    tileAt(tileX: i32, tileY: i32): u8 {
        const chunk = this.chunkAtTile(tileX, tileY);
        if (chunk === null) return ROCK;
        return unchecked(chunk.tiles[(tileX & LAST_TILE) + ((tileY & LAST_TILE) << CHUNK_SHIFT)]);
    }

    setTile(tileX: i32, tileY: i32, tile: u8): void {
        const chunk = this.chunkAtTile(tileX, tileY);
        if (chunk === null) return;
        unchecked(chunk.tiles[(tileX & LAST_TILE) + ((tileY & LAST_TILE) << CHUNK_SHIFT)] = tile);
        this.edits++;
    }

    isSolidTile(tileX: i32, tileY: i32): bool {
        return this.tileAt(tileX, tileY) !== FLOOR;
    }

    isSolidAt(x: f64, y: f64): bool {
        return this.isSolidTile(tileOf(x), tileOf(y));
    }

    raycast(originX: f64, originY: f64, directionX: f64, directionY: f64, maxDistance: f64): f64 {
        let tileX = tileOf(originX);
        let tileY = tileOf(originY);
        if (this.isSolidTile(tileX, tileY)) return 0;

        const stepX: i32 = directionX > 0 ? 1 : -1;
        const stepY: i32 = directionY > 0 ? 1 : -1;
        const distancePerTileX = directionX === 0 ? Infinity : Math.abs(TILE_SIZE / directionX);
        const distancePerTileY = directionY === 0 ? Infinity : Math.abs(TILE_SIZE / directionY);
        const nextBoundaryX = directionX > 0 ? <f64>(tileX + 1) * TILE_SIZE : <f64>tileX * TILE_SIZE;
        const nextBoundaryY = directionY > 0 ? <f64>(tileY + 1) * TILE_SIZE : <f64>tileY * TILE_SIZE;
        let distanceToNextX = directionX === 0 ? Infinity : (nextBoundaryX - originX) / directionX;
        let distanceToNextY = directionY === 0 ? Infinity : (nextBoundaryY - originY) / directionY;

        while (true) {
            let distance: f64;
            if (distanceToNextX < distanceToNextY) {
                distance = distanceToNextX;
                tileX += stepX;
                distanceToNextX += distancePerTileX;
            } else {
                distance = distanceToNextY;
                tileY += stepY;
                distanceToNextY += distancePerTileY;
            }
            if (distance >= maxDistance) return maxDistance;
            if (this.isSolidTile(tileX, tileY)) return distance;
        }
    }

    hasLineOfSight(from: Vector, to: Vector): bool {
        const distance = Math.hypot(to.x - from.x, to.y - from.y);
        if (distance === 0) return !this.isSolidAt(from.x, from.y);
        return this.raycast(from.x, from.y, (to.x - from.x) / distance, (to.y - from.y) / distance, distance) >= distance;
    }

    chunksNear(x: f64, y: f64, radius: f64): Chunk[] {
        const nearby = this.nearby;
        nearby.length = 0;
        const lastCy = chunkIndexOf(y + radius), lastCx = chunkIndexOf(x + radius);
        for (let cy = chunkIndexOf(y - radius); cy <= lastCy; cy++) {
            for (let cx = chunkIndexOf(x - radius); cx <= lastCx; cx++) {
                const chunk = this.chunks.chunkAt(cx, cy);
                if (chunk !== null) nearby.push(chunk);
            }
        }
        return nearby;
    }

    openFloorNear(point: Vector, radius: f64, out: Vector[]): i32 {
        let found = 0;
        const radiusSquared = radius * radius;
        const nearby = this.chunksNear(point.x, point.y, radius);
        for (let c = 0; c < nearby.length; c++) {
            const chunk = unchecked(nearby[c]);
            const openFloor = chunk.openFloor;
            for (let i = 0; i < chunk.openFloorFloats; i += 2) {
                const x = <f64>unchecked(openFloor[i]), y = <f64>unchecked(openFloor[i + 1]);
                const dx = x - point.x, dy = y - point.y;
                if (dx * dx + dy * dy > radiusSquared) continue;
                if (found === out.length) out.push(new Vector());
                unchecked(out[found++]).set(x, y);
            }
        }
        return found;
    }

    randomOpenFloorNear(point: Vector, radius: f64, random: Random, out: Vector): bool {
        let seen: f64 = 0;
        const radiusSquared = radius * radius;
        const nearby = this.chunksNear(point.x, point.y, radius);
        for (let c = 0; c < nearby.length; c++) {
            const chunk = unchecked(nearby[c]);
            const openFloor = chunk.openFloor;
            for (let i = 0; i < chunk.openFloorFloats; i += 2) {
                const x = <f64>unchecked(openFloor[i]), y = <f64>unchecked(openFloor[i + 1]);
                const dx = x - point.x, dy = y - point.y;
                if (dx * dx + dy * dy > radiusSquared) continue;
                seen++;
                if (random.next() * seen < 1) out.set(x, y);
            }
        }
        return seen > 0;
    }

    spawnPoint(out: Vector): Vector {
        const centre = new Vector(CHUNK_SIZE / 2, CHUNK_SIZE / 2);
        const candidates: Vector[] = [];
        const count = this.openFloorNear(centre, CHUNK_SIZE, candidates);
        out.copy(centre);
        let nearest = Infinity;
        for (let i = 0; i < count; i++) {
            const distance = unchecked(candidates[i]).distanceTo(centre);
            if (distance < nearest) {
                nearest = distance;
                out.copy(unchecked(candidates[i]));
            }
        }
        return out;
    }

    private chunkAtTile(tileX: i32, tileY: i32): Chunk | null {
        const cx = tileX >> CHUNK_SHIFT, cy = tileY >> CHUNK_SHIFT;
        const cached = this.cachedChunk;
        if (cached !== null && cached.cx === cx && cached.cy === cy) return cached;
        const chunk = this.chunks.chunkAt(cx, cy);
        if (chunk !== null) this.cachedChunk = chunk;
        return chunk;
    }
}
