import { Chunk } from '../../world/Chunk';

const COORD_MASK: u64 = (1 << 24) - 1;
const TAG_SHIFT: u64 = 12;
const INDEX_MASK: u64 = (1 << TAG_SHIFT) - 1;

export enum SpawnTag {
    DOOR = 1,
    LAMP = 2,
    WALL_LIGHT = 3,
    ZOMBIE = 4,
}

export function spawnKeyOf(chunk: Chunk, tag: SpawnTag, index: i32): u64 {
    return ((<u64><u32>chunk.cx & COORD_MASK) << 40) | ((<u64><u32>chunk.cy & COORD_MASK) << 16) | (<u64>tag << TAG_SHIFT) | (<u64>index & INDEX_MASK);
}
