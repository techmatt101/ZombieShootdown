import goldenJson from '../generation-golden.json';

export const GOLDEN_SEEDS : readonly number[] = [0, 1, 7, 42, 123456789, 4294967295];
export const GOLDEN_FIRST_CHUNK = -3;
export const GOLDEN_LAST_CHUNK = 3;
export const GOLDEN_CHUNK_COUNT = 294;

const HASH_HEX_LENGTH = 16;
const DOOR_SIDE_TOP = 0;
const DOOR_SIDE_LEFT = 1;
const INTS_PER_DOOR = 3;

export interface GoldenHashes {
    readonly tiles : string;
    readonly wallDirections : string;
    readonly floorRotations : string;
    readonly corners : string;
    readonly openFloor : string;
    readonly zombies : string;
    readonly lamps : string;
    readonly wallLights : string;
    readonly doors : string;
}

export interface ChunkArrays {
    readonly tiles : Uint8Array;
    readonly wallDirections : Uint8Array;
    readonly floorRotations : Uint8Array;
    readonly corners : Float32Array;
    readonly openFloor : Float32Array;
    readonly zombieSpawns : Float32Array;
    readonly lampSpawns : Float32Array;
    readonly wallLightSpawns : Float32Array;
    readonly doorTriples : Int32Array;
}

export interface DoorShape {
    readonly x : number;
    readonly y : number;
    readonly width : number;
    readonly isHorizontal : boolean;
}

export const golden = goldenJson as Record<string, GoldenHashes>;

export function goldenKey(seed : number, cx : number, cy : number) : string {
    return `${seed}:${cx},${cy}`;
}

export function goldenChunks() : { seed : number; cx : number; cy : number }[] {
    const chunks : { seed : number; cx : number; cy : number }[] = [];
    for (let s = 0; s < GOLDEN_SEEDS.length; s++) {
        for (let cy = GOLDEN_FIRST_CHUNK; cy <= GOLDEN_LAST_CHUNK; cy++) {
            for (let cx = GOLDEN_FIRST_CHUNK; cx <= GOLDEN_LAST_CHUNK; cx++) chunks.push({ seed: GOLDEN_SEEDS[s], cx, cy });
        }
    }
    return chunks;
}

export function doorTriples(doors : readonly DoorShape[]) : Int32Array {
    const triples = new Int32Array(doors.length * INTS_PER_DOOR);
    for (let i = 0; i < doors.length; i++) {
        const door = doors[i];
        triples[i * INTS_PER_DOOR] = door.isHorizontal ? DOOR_SIDE_TOP : DOOR_SIDE_LEFT;
        triples[i * INTS_PER_DOOR + 1] = door.isHorizontal ? door.x : door.y;
        triples[i * INTS_PER_DOOR + 2] = door.width;
    }
    return triples;
}

async function hashOf(view : ArrayBufferView) : Promise<string> {
    const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)));
    let hex = '';
    for (let i = 0; i < digest.length; i++) hex += digest[i].toString(16).padStart(2, '0');
    return hex.slice(0, HASH_HEX_LENGTH);
}

export async function hashesOf(chunk : ChunkArrays) : Promise<GoldenHashes> {
    return {
        tiles: await hashOf(chunk.tiles),
        wallDirections: await hashOf(chunk.wallDirections),
        floorRotations: await hashOf(chunk.floorRotations),
        corners: await hashOf(chunk.corners),
        openFloor: await hashOf(chunk.openFloor),
        zombies: await hashOf(chunk.zombieSpawns),
        lamps: await hashOf(chunk.lampSpawns),
        wallLights: await hashOf(chunk.wallLightSpawns),
        doors: await hashOf(chunk.doorTriples),
    };
}

export async function goldenMismatches(chunkAt : (seed : number, cx : number, cy : number) => ChunkArrays | Promise<ChunkArrays>) : Promise<string[]> {
    const mismatches : string[] = [];
    const chunks = goldenChunks();
    for (let i = 0; i < chunks.length; i++) {
        const { seed, cx, cy } = chunks[i];
        const key = goldenKey(seed, cx, cy);
        const actual = await hashesOf(await chunkAt(seed, cx, cy));
        const expected = golden[key];
        const fields = Object.keys(expected) as (keyof GoldenHashes)[];
        for (let f = 0; f < fields.length; f++) {
            if (actual[fields[f]] !== expected[fields[f]]) mismatches.push(`${key} ${fields[f]}`);
        }
    }
    return mismatches;
}
