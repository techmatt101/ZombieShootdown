import {
    generateChunk, tiles, wallDirections, floorRotations, corners, openFloor, zombieSpawns, lampSpawns, wallLightSpawns, doors,
    cornerFloatCount as cornerFloats, openFloorFloatCount as openFloorFloats, zombieSpawnFloatCount as zombieSpawnFloats,
    lampSpawnFloatCount as lampSpawnFloats, wallLightSpawnFloatCount as wallLightSpawnFloats, doorCount,
} from './world/generateChunk';

export function generate(seed: i32, cx: i32, cy: i32): void {
    generateChunk(seed, cx, cy);
}

export function tilesPointer(): usize { return changetype<usize>(tiles); }
export function wallDirectionsPointer(): usize { return changetype<usize>(wallDirections); }
export function floorRotationsPointer(): usize { return changetype<usize>(floorRotations); }
export function cornersPointer(): usize { return changetype<usize>(corners); }
export function openFloorPointer(): usize { return changetype<usize>(openFloor); }
export function zombieSpawnsPointer(): usize { return changetype<usize>(zombieSpawns); }
export function lampSpawnsPointer(): usize { return changetype<usize>(lampSpawns); }
export function wallLightSpawnsPointer(): usize { return changetype<usize>(wallLightSpawns); }
export function doorsPointer(): usize { return changetype<usize>(doors); }

export function cornerFloatCount(): i32 { return cornerFloats(); }
export function openFloorFloatCount(): i32 { return openFloorFloats(); }
export function zombieSpawnFloatCount(): i32 { return zombieSpawnFloats(); }
export function lampSpawnFloatCount(): i32 { return lampSpawnFloats(); }
export function wallLightSpawnFloatCount(): i32 { return wallLightSpawnFloats(); }
export function doorCountValue(): i32 { return doorCount(); }
