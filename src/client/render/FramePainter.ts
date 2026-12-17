import { Blend } from 'apparatus/client/render/draw/Blend';
import { rgb } from 'apparatus/client/render/draw/colour';
import type { DrawList, Picture } from 'apparatus/client/render/draw/DrawList';
import { Space } from 'apparatus/client/render/draw/Space';
import type { WorldDrawing } from 'apparatus/client/render/Renderer';
import type { HdrLighting } from 'apparatus/lighting/client/HdrLighting';
import { FLOATS_PER_SPRITE, INTS_PER_RUN, isAdditiveKind, SpriteKind, type FrameData } from '../../engine/FrameData';
import type { EngineLightFrame } from './EngineLightFrame';
import type { SpritePictures } from './SpritePictures';
import type { ZsFrame } from './ZsFrame';

const CHANNEL_MAX = 255;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
const UNTURNED = 0;
const OPAQUE = 1;
const WHOLE_START = 0;
const WHOLE_END = 1;

enum SpriteAt {
    X,
    Y,
    ROTATION,
    NORMALS,
    LEFT,
    TOP,
    WIDTH,
    HEIGHT,
    U0,
    V0,
    U1,
    V1,
    RED,
    GREEN,
    BLUE,
    ALPHA,
}

enum RunAt {
    TEXTURE,
    NORMALS,
    KIND,
    FIRST,
    COUNT,
}

function channel(value : number) {
    return Math.round(value * CHANNEL_MAX);
}

function isInSight(kind : SpriteKind) {
    return kind === SpriteKind.SCENE_IN_SIGHT || kind === SpriteKind.ADDITIVE_IN_SIGHT;
}

export class FramePainter implements WorldDrawing<ZsFrame> {
    isLit = true;
    readonly #lighting : HdrLighting;
    readonly #pictures : SpritePictures;
    readonly #lightFrame : EngineLightFrame;

    constructor(lighting : HdrLighting, pictures : SpritePictures, lightFrame : EngineLightFrame) {
        this.#lighting = lighting;
        this.#pictures = pictures;
        this.#lightFrame = lightFrame;
    }

    draw(list : DrawList, _textures : unknown, frame : ZsFrame) {
        const data = frame.data;
        const zoom = data.zoom;
        list.space(Space.WORLD, zoom, 0, 0, zoom, -Math.trunc(data.viewLeft) * zoom, -Math.trunc(data.viewTop) * zoom);
        const lightFrame = this.#lightFrame;
        lightFrame.read(data);
        const isLit = this.isLit;
        this.#lighting.light(list, lightFrame, isLit);
        this.#drawRuns(list, data, isLit, false);
        if (isLit) this.#lighting.composite(list, lightFrame);
        this.#drawRuns(list, data, isLit, true);
    }

    #drawRuns(list : DrawList, data : FrameData, isLit : boolean, isAdditivePass : boolean) {
        const runs = data.i32;
        const ids = this.#lighting.ids;
        const blend = isAdditivePass ? Blend.ADD : Blend.NORMAL;
        for (let i = 0; i < data.runCount; i++) {
            const run = data.runOffset + i * INTS_PER_RUN;
            const kind : SpriteKind = runs[run + RunAt.KIND];
            if (isAdditiveKind(kind) !== isAdditivePass) continue;
            const picture = this.#pictures.pictureOf(runs[run + RunAt.TEXTURE]);
            if (picture === null) continue;
            const look = isLit && isInSight(kind) ? ids.inSightLook : ids.litLook;
            const first = runs[run + RunAt.FIRST], last = first + runs[run + RunAt.COUNT];
            for (let s = first; s < last; s++) {
                this.#drawSprite(list, data.f32, data.spriteOffset + s * FLOATS_PER_SPRITE, picture, look, blend);
            }
        }
    }

    #drawSprite(list : DrawList, f32 : Float32Array, at : number, picture : Picture, look : number, blend : Blend) {
        const rotation = f32[at + SpriteAt.ROTATION];
        const width = f32[at + SpriteAt.WIDTH], height = f32[at + SpriteAt.HEIGHT];
        const middleX = f32[at + SpriteAt.LEFT] + width / 2, middleY = f32[at + SpriteAt.TOP] + height / 2;
        let x = f32[at + SpriteAt.X] + middleX, y = f32[at + SpriteAt.Y] + middleY;
        if (rotation !== UNTURNED) {
            const cos = Math.cos(rotation), sin = Math.sin(rotation);
            x = f32[at + SpriteAt.X] + middleX * cos - middleY * sin;
            y = f32[at + SpriteAt.Y] + middleX * sin + middleY * cos;
        }
        const sprite = list.sprite(picture, x - width / 2, y - height / 2, width, height).look(look);
        if (rotation !== UNTURNED) sprite.turn(rotation);
        if (blend !== Blend.NORMAL) sprite.blend(blend);
        const alpha = f32[at + SpriteAt.ALPHA];
        if (alpha !== OPAQUE) sprite.alpha(alpha);
        const u0 = f32[at + SpriteAt.U0], v0 = f32[at + SpriteAt.V0], u1 = f32[at + SpriteAt.U1], v1 = f32[at + SpriteAt.V1];
        if (u0 !== WHOLE_START || v0 !== WHOLE_START || u1 !== WHOLE_END || v1 !== WHOLE_END) sprite.crop(u0, v0, u1 - u0, v1 - v0);
        const red = f32[at + SpriteAt.RED], green = f32[at + SpriteAt.GREEN], blue = f32[at + SpriteAt.BLUE];
        if (red !== OPAQUE || green !== OPAQUE || blue !== OPAQUE) {
            sprite.tint(rgb(channel(red) * (1 << RED_SHIFT) + channel(green) * (1 << GREEN_SHIFT) + channel(blue)));
        }
    }
}
