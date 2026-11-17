const COORD_BITS: u64 = 24;
const COORD_MASK: u64 = (1 << COORD_BITS) - 1;
const TAG_SHIFT: u64 = 12;
const INDEX_MASK: u64 = (1 << TAG_SHIFT) - 1;

export const TAG_DOOR: u64 = 1;
export const TAG_LAMP: u64 = 2;
export const TAG_WALL_LIGHT: u64 = 3;
export const TAG_ZOMBIE: u64 = 4;

export function spawnKeyOf(cx: i32, cy: i32, tag: u64, index: i32): u64 {
    return ((<u64><u32>cx & COORD_MASK) << 40) | ((<u64><u32>cy & COORD_MASK) << 16) | (tag << TAG_SHIFT) | (<u64>index & INDEX_MASK);
}
