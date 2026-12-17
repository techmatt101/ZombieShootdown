import { ChunkData } from 'apparatus/contract/world/chunk';

export const FLOATS_PER_ZOMBIE_SPAWN : i32 = 2;
export const FLOATS_PER_LAMP_SPAWN : i32 = 3;
export const FLOATS_PER_WALL_LIGHT_SPAWN : i32 = 4;

export class ZsChunkData extends ChunkData {
    zombieSpawns : Float32Array = new Float32Array(0);
    lampSpawns : Float32Array = new Float32Array(0);
    wallLightSpawns : Float32Array = new Float32Array(0);
}
