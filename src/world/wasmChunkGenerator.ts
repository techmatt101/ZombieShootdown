import { CHUNK_TILES } from './constants';
import { wasmUrl } from 'virtual:zs-worldgen-wasm';
import { instantiateWasm } from '../core/wasmModule';

export interface ChunkTiles {
    tiles : Uint8Array;
    wallDirections : Uint8Array;
    floorRotations : Uint8Array;
}

export type ChunkTileGenerator = (seed : number, cx : number, cy : number) => ChunkTiles;

interface ChunkGeneratorExports {
    memory : WebAssembly.Memory;
    generate(seed : number, cx : number, cy : number) : void;
    tilesPointer() : number;
    wallDirectionsPointer() : number;
    floorRotationsPointer() : number;
}

const TILE_COUNT = CHUNK_TILES * CHUNK_TILES;

const imports = {
    env: {
        abort() {
            throw new Error('wasm chunk generator aborted');
        },
    },
};

export async function loadChunkTileGenerator() : Promise<ChunkTileGenerator> {
    const instance = await instantiateWasm(wasmUrl, imports);
    const wasm = instance.exports as unknown as ChunkGeneratorExports;
    let buffer : ArrayBuffer | null = null;
    const chunk : ChunkTiles = { tiles: new Uint8Array(0), wallDirections: new Uint8Array(0), floorRotations: new Uint8Array(0) };
    return (seed, cx, cy) => {
        wasm.generate(seed, cx, cy);
        if (wasm.memory.buffer !== buffer) {
            buffer = wasm.memory.buffer;
            chunk.tiles = new Uint8Array(buffer, wasm.tilesPointer(), TILE_COUNT);
            chunk.wallDirections = new Uint8Array(buffer, wasm.wallDirectionsPointer(), TILE_COUNT);
            chunk.floorRotations = new Uint8Array(buffer, wasm.floorRotationsPointer(), TILE_COUNT);
        }
        return chunk;
    };
}
