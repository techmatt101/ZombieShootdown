import { ZsTexture, frameOfSprite, textureOfSprite } from '../../contract/sprites/zsSprites';
import { GameImage, type ImageSize, type ImageSizes } from '../art/gameSprites';

const PLAYER_FRAME_WIDTH = 30;
const PLAYER_FRAME_HEIGHT = 18;
const ZOMBIE_FRAME_WIDTH = 28;
const ZOMBIE_FRAME_HEIGHT = 20;
const DEATH_CELL = 33;
const DEATH_FRAME_LEFTS = [1, 32, 64, 111];

export class Crop {
    u0 = 0;
    v0 = 0;
    u1 = 1;
    v1 = 1;
}

export class SpriteCrops {
    readonly #sizes : ImageSizes;

    constructor(sizes : ImageSizes) {
        this.#sizes = sizes;
    }

    cropOf(sprite : number, out : Crop) : boolean {
        const texture = textureOfSprite(sprite), frame = frameOfSprite(sprite);
        const sizes = this.#sizes;
        if (texture === ZsTexture.PLAYER) return cut(out, sizes[GameImage.PLAYER], 0, frame * PLAYER_FRAME_HEIGHT, PLAYER_FRAME_WIDTH, PLAYER_FRAME_HEIGHT);
        if (texture === ZsTexture.ZOMBIE || texture === ZsTexture.ZOMBIE_EYES) {
            return cut(out, sizes[GameImage.ZOMBIE], 0, frame * ZOMBIE_FRAME_HEIGHT, ZOMBIE_FRAME_WIDTH, ZOMBIE_FRAME_HEIGHT);
        }
        if (texture === ZsTexture.ZOMBIE_DEATH) return cut(out, sizes[GameImage.ZOMBIE_DEATH], DEATH_FRAME_LEFTS[frame], 0, DEATH_CELL, DEATH_CELL);
        return false;
    }
}

function cut(out : Crop, sheet : ImageSize, x : number, y : number, width : number, height : number) : boolean {
    if (sheet.width === 0 || sheet.height === 0) return false;
    out.u0 = Math.fround(x / sheet.width);
    out.v0 = Math.fround(y / sheet.height);
    out.u1 = Math.fround((x + width) / sheet.width);
    out.v1 = Math.fround((y + height) / sheet.height);
    return true;
}
