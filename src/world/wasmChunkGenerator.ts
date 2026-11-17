import { CHUNK_TILES } from './constants';
import instantiateGenerator from './wasm/generateChunk.wasm?init';
import type { ChunkData, ChunkDoor, DoorSide } from './generateChunk';

export type ChunkGenerator = (seed : number, cx : number, cy : number) => ChunkData;

interface ChunkGeneratorExports {
    memory : WebAssembly.Memory;
    generate(seed : number, cx : number, cy : number) : void;
    tilesPointer() : number;
    wallDirectionsPointer() : number;
    floorRotationsPointer() : number;
    cornersPointer() : number;
    openFloorPointer() : number;
    zombieSpawnsPointer() : number;
    lampSpawnsPointer() : number;
    wallLightSpawnsPointer() : number;
    doorsPointer() : number;
    cornerFloatCount() : number;
    openFloorFloatCount() : number;
    zombieSpawnFloatCount() : number;
    lampSpawnFloatCount() : number;
    wallLightSpawnFloatCount() : number;
    doorCountValue() : number;
}

const TILE_COUNT = CHUNK_TILES * CHUNK_TILES;
const INTS_PER_DOOR = 3;

const imports = {
    env: {
        abort() {
            throw new Error('wasm chunk generator aborted');
        },
    },
};

export async function loadWasmChunkGenerator() : Promise<ChunkGenerator> {
    const instance = await instantiateGenerator(imports);
    return wasmChunkGenerator(instance.exports as unknown as ChunkGeneratorExports);
}

function wasmChunkGenerator(wasm : ChunkGeneratorExports) : ChunkGenerator {
    const pointers = {
        tiles: wasm.tilesPointer(),
        wallDirections: wasm.wallDirectionsPointer(),
        floorRotations: wasm.floorRotationsPointer(),
        corners: wasm.cornersPointer(),
        openFloor: wasm.openFloorPointer(),
        zombieSpawns: wasm.zombieSpawnsPointer(),
        lampSpawns: wasm.lampSpawnsPointer(),
        wallLightSpawns: wasm.wallLightSpawnsPointer(),
        doors: wasm.doorsPointer(),
    };

    return (seed, cx, cy) => {
        wasm.generate(seed, cx, cy);
        const buffer = wasm.memory.buffer;
        const copyBytes = (pointer : number) => new Uint8Array(buffer, pointer, TILE_COUNT).slice();
        const copyFloats = (pointer : number, count : number) => new Float32Array(buffer, pointer, count).slice();
        return {
            cx,
            cy,
            tiles: copyBytes(pointers.tiles),
            lampSpawns: copyFloats(pointers.lampSpawns, wasm.lampSpawnFloatCount()),
            wallLightSpawns: copyFloats(pointers.wallLightSpawns, wasm.wallLightSpawnFloatCount()),
            wallDirections: copyBytes(pointers.wallDirections),
            floorRotations: copyBytes(pointers.floorRotations),
            corners: copyFloats(pointers.corners, wasm.cornerFloatCount()),
            openFloor: copyFloats(pointers.openFloor, wasm.openFloorFloatCount()),
            zombieSpawns: copyFloats(pointers.zombieSpawns, wasm.zombieSpawnFloatCount()),
            doors: readDoors(new Int32Array(buffer, pointers.doors, wasm.doorCountValue() * INTS_PER_DOOR)),
        };
    };
}

function readDoors(packed : Int32Array) : ChunkDoor[] {
    const doors : ChunkDoor[] = [];
    for (let i = 0; i < packed.length; i += INTS_PER_DOOR) {
        doors.push({ side: packed[i] as DoorSide, start: packed[i + 1], width: packed[i + 2] });
    }
    return doors;
}
