import { generateChunk, type ChunkData } from '../world/generateChunk';
import { renderChunk } from '../world/renderChunk';
import type { TileAtlas } from '../world/tileAtlas';
import { loadWasmChunkGenerator, type ChunkGenerator } from '../world/wasmChunkGenerator';

export type WorldgenRequest =
    | { type : 'useWasm' }
    | { type : 'atlas'; atlas : TileAtlas }
    | { type : 'chunk'; seed : number; cx : number; cy : number };

export interface WorldgenResponse {
    chunk : ChunkData;
    bitmap : ImageBitmap | null;
    normals : ImageBitmap | null;
}

let atlas : TileAtlas | null = null;
let generate : ChunkGenerator = generateChunk;
let generatorReady : Promise<unknown> = Promise.resolve();

self.addEventListener('message', async (e : MessageEvent<WorldgenRequest>) => {
    const request = e.data;
    if (request.type === 'useWasm') {
        generatorReady = loadWasmChunkGenerator().then((wasmGenerator) => generate = wasmGenerator);
        return;
    }
    if (request.type === 'atlas') {
        atlas = request.atlas;
        return;
    }

    await generatorReady;
    const chunk = generate(request.seed, request.cx, request.cy);
    const rendered = atlas === null ? null : renderChunk(chunk, atlas);
    const response : WorldgenResponse = { chunk, bitmap: rendered?.bitmap ?? null, normals: rendered?.normals ?? null };
    const transfer : Transferable[] = [
        chunk.tiles.buffer, chunk.wallDirections.buffer, chunk.floorRotations.buffer,
        chunk.corners.buffer, chunk.openFloor.buffer, chunk.zombieSpawns.buffer, chunk.lampSpawns.buffer, chunk.wallLightSpawns.buffer,
    ];
    if (rendered !== null) {
        transfer.push(rendered.bitmap, rendered.normals);
    }
    self.postMessage(response, { transfer });
});
