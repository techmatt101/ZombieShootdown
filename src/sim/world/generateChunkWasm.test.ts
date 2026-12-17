import { describe, expect, it } from 'vitest';
import type { ChunkDoor } from 'apparatus/contract/world/chunk';
import { generateChunk } from './generateChunk';
import { NUMBERS_PER_DOOR } from './generateChunkWasm';
import { doorTriples, goldenChunks, goldenMismatches } from './testing/chunkGolden';
import type { ChunkArrays, DoorShape } from './testing/chunkGolden';

interface ChunkExports {
    chunkTiles(seed : number, cx : number, cy : number) : Uint8Array;
    chunkWallDirections(seed : number, cx : number, cy : number) : Uint8Array;
    chunkFloorRotations(seed : number, cx : number, cy : number) : Uint8Array;
    chunkCorners(seed : number, cx : number, cy : number) : Float32Array;
    chunkOpenFloor(seed : number, cx : number, cy : number) : Float32Array;
    chunkRooms(seed : number, cx : number, cy : number) : Uint8Array;
    chunkZombieSpawns(seed : number, cx : number, cy : number) : Float32Array;
    chunkLampSpawns(seed : number, cx : number, cy : number) : Float32Array;
    chunkWallLightSpawns(seed : number, cx : number, cy : number) : Float32Array;
    chunkDoors(seed : number, cx : number, cy : number) : Float64Array;
}

interface Built {
    readonly wasm : string;
}

interface BuildFlags {
    readonly math : 'engine' | 'asc';
    readonly runtime : 'minimal' | 'stub';
    readonly noAssert : boolean;
}

interface WasmTool {
    buildWasm(options : { root : string; entry : string; sources : readonly string[] } & BuildFlags) : Promise<Built>;
    loadWasm(built : Built) : Promise<ChunkExports>;
}

interface NodeUrl {
    fileURLToPath(url : URL) : string;
}

const ENTRY = 'src/sim/world/generateChunkWasm.ts';
const SOURCES = ['src/sim', 'src/contract'];
const BUILD_TIMEOUT_MS = 180_000;
const DOOR_X = 0;
const DOOR_Y = 1;
const DOOR_WIDTH = 2;
const DOOR_IS_HORIZONTAL = 3;

const BUILDS : { name : string; flags : BuildFlags }[] = [
    { name: "the engine's build", flags: { math: 'engine', runtime: 'minimal', noAssert: false } },
    { name: "asc's own Math and the stub runtime, as the old worldgen wasm was built", flags: { math: 'asc', runtime: 'stub', noAssert: true } },
];

const nodeModule = <T>(name : string) => import(/* @vite-ignore */ name) as Promise<T>;

async function loadBuild(flags : BuildFlags) : Promise<ChunkExports> {
    const [{ buildWasm, loadWasm }, url] = await Promise.all([nodeModule<WasmTool>('apparatus/tools/asc/wasm'), nodeModule<NodeUrl>('node:url')]);
    const root = url.fileURLToPath(new URL('../../..', import.meta.url));
    return loadWasm(await buildWasm({ root, entry: ENTRY, sources: SOURCES, ...flags }));
}

function doorsOf(numbers : Float64Array) : DoorShape[] {
    const doors : DoorShape[] = [];
    for (let at = 0; at < numbers.length; at += NUMBERS_PER_DOOR) {
        doors.push({ x: numbers[at + DOOR_X], y: numbers[at + DOOR_Y], width: numbers[at + DOOR_WIDTH], isHorizontal: numbers[at + DOOR_IS_HORIZONTAL] === 1 });
    }
    return doors;
}

function shapesOf(doors : readonly ChunkDoor[]) : DoorShape[] {
    const shapes : DoorShape[] = [];
    for (let i = 0; i < doors.length; i++) {
        const { x, y, width, isHorizontal } = doors[i];
        shapes.push({ x, y, width, isHorizontal });
    }
    return shapes;
}

function wasmArrays(wasm : ChunkExports, seed : number, cx : number, cy : number) : ChunkArrays {
    return {
        tiles: wasm.chunkTiles(seed, cx, cy),
        wallDirections: wasm.chunkWallDirections(seed, cx, cy),
        floorRotations: wasm.chunkFloorRotations(seed, cx, cy),
        corners: wasm.chunkCorners(seed, cx, cy),
        openFloor: wasm.chunkOpenFloor(seed, cx, cy),
        zombieSpawns: wasm.chunkZombieSpawns(seed, cx, cy),
        lampSpawns: wasm.chunkLampSpawns(seed, cx, cy),
        wallLightSpawns: wasm.chunkWallLightSpawns(seed, cx, cy),
        doorTriples: doorTriples(doorsOf(wasm.chunkDoors(seed, cx, cy))),
    };
}

describe.each(BUILDS)('the generator built by asc ($name)', ({ flags }) => {
    it('generates every golden chunk byte for byte as the AssemblyScript generator did', async () => {
        const wasm = await loadBuild(flags);
        expect(await goldenMismatches((seed, cx, cy) => wasmArrays(wasm, seed, cx, cy))).toEqual([]);
    }, BUILD_TIMEOUT_MS);

    it('lays out the same rooms and doors as the TypeScript', async () => {
        const wasm = await loadBuild(flags);
        const chunks = goldenChunks();
        for (let i = 0; i < chunks.length; i++) {
            const { seed, cx, cy } = chunks[i];
            const chunk = generateChunk(seed, cx, cy);
            expect(wasm.chunkRooms(seed, cx, cy)).toEqual(chunk.rooms);
            expect(doorsOf(wasm.chunkDoors(seed, cx, cy))).toEqual(shapesOf(chunk.doors));
        }
    }, BUILD_TIMEOUT_MS);
});
