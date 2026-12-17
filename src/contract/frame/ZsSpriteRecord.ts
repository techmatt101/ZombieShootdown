import { FLOATS_PER_ZS_SPRITE } from './zsFrameLayout';

export const MOST_SPRITES : i32 = 8192;

export class ZsSpriteRecord {
    numbers : Float32Array = new Float32Array(MOST_SPRITES * FLOATS_PER_ZS_SPRITE);
    count : i32 = 0;
}
