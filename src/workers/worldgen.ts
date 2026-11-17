import { renderChunk } from '../world/renderChunk';
import type { TileAtlas } from '../world/tileAtlas';
import { loadChunkTileGenerator } from '../world/wasmChunkGenerator';

export type WorldgenRequest =
    | { type : 'atlas'; atlas : TileAtlas }
    | { type : 'chunk'; seed : number; slot : number; cx : number; cy : number };

export interface WorldgenResponse {
    slot : number;
    cx : number;
    cy : number;
    bitmap : ImageBitmap;
    normals : ImageBitmap;
}

let atlas : TileAtlas | null = null;
const generatorReady = loadChunkTileGenerator();

self.addEventListener('message', async (e : MessageEvent<WorldgenRequest>) => {
    const request = e.data;
    if (request.type === 'atlas') {
        atlas = request.atlas;
        return;
    }
    const generate = await generatorReady;
    if (atlas === null) return;
    const rendered = renderChunk(generate(request.seed, request.cx, request.cy), atlas);
    const response : WorldgenResponse = { slot: request.slot, cx: request.cx, cy: request.cy, bitmap: rendered.bitmap, normals: rendered.normals };
    self.postMessage(response, { transfer: [rendered.bitmap, rendered.normals] });
});
