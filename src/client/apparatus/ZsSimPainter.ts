import type { ChunkPicture, ChunkPictureListener } from 'apparatus/client/chunks/ChunkBitmaps';
import { Blend } from 'apparatus/client/render/draw/Blend';
import { rgb } from 'apparatus/client/render/draw/colour';
import type { DataPicture } from 'apparatus/client/render/draw/DataPicture';
import type { DrawList, Picture } from 'apparatus/client/render/draw/DrawList';
import { Space } from 'apparatus/client/render/draw/Space';
import type { WorldDrawing } from 'apparatus/client/render/Renderer';
import { CHUNK_SIZE } from 'apparatus/contract/world/constants';
import type { HdrLighting } from 'apparatus/lighting/client/HdrLighting';
import { RecordLightFrame } from 'apparatus/lighting/client/RecordLightFrame';
import { LightFrameRecord } from 'apparatus/lighting/contract/LightFrameRecord';
import { FLOATS_PER_ZS_SPRITE, ZsShade, ZsSpriteAt, isAdditiveKind, isInSightKind } from '../../contract/frame/zsFrameLayout';
import { NUMBERS_PER_FLOOR } from '../../contract/frame/ZsFloorList';
import { textureOfSprite } from '../../contract/sprites/zsSprites';
import type { MaskPictures } from '../render/MaskPictures';
import type { SpritePictures } from '../render/SpritePictures';
import type { ZsSimFrame } from '../sim/ZsSimFrame';
import { Crop, type SpriteCrops } from './SpriteCrops';
import type { ZsFloorLook } from './ZsFloors';

const UNTURNED = 0;
const OPAQUE = 1;
const BLACK = rgb(0x000000);
const CHUNK_KEY_OFFSET = 1 << 15;
const CHUNK_KEY_SPAN = 1 << 16;

function chunkNumber(cx : number, cy : number) {
    return (cx + CHUNK_KEY_OFFSET) * CHUNK_KEY_SPAN + cy + CHUNK_KEY_OFFSET;
}

export class ZsSimPainter implements WorldDrawing<ZsSimFrame>, ChunkPictureListener<ZsFloorLook> {
    isLit = true;
    readonly #lighting : HdrLighting;
    readonly #pictures : SpritePictures;
    readonly #crops : SpriteCrops;
    readonly #lightFrame : RecordLightFrame;
    readonly #floors = new Map<number, ChunkPicture<ZsFloorLook>>();
    readonly #crop = new Crop();

    constructor(lighting : HdrLighting, pictures : SpritePictures, crops : SpriteCrops, masks : MaskPictures) {
        this.#lighting = lighting;
        this.#pictures = pictures;
        this.#crops = crops;
        this.#lightFrame = new RecordLightFrame(new LightFrameRecord(), {
            memoryMask(record : LightFrameRecord, i : number) : DataPicture {
                const mask = record.memoryMasks[i];
                return masks.maskOf(record.u32[record.memoryIdOffset + i], record.u32[record.memoryVersionOffset + i], mask, mask.byteOffset);
            },
        });
    }

    pictured(chunk : ChunkPicture<ZsFloorLook>) {
        this.#floors.set(chunkNumber(chunk.cx, chunk.cy), chunk);
    }

    forgotten(chunk : ChunkPicture<ZsFloorLook>) {
        const number = chunkNumber(chunk.cx, chunk.cy);
        if (this.#floors.get(number) === chunk) this.#floors.delete(number);
    }

    draw(list : DrawList, _textures : unknown, frame : ZsSimFrame) {
        const light = frame.light;
        const zoom = light.zoom;
        list.space(Space.WORLD, zoom, 0, 0, zoom, -Math.trunc(light.viewLeft) * zoom, -Math.trunc(light.viewTop) * zoom);
        const lightFrame = this.#lightFrame;
        lightFrame.read(light);
        const isLit = this.isLit;
        this.#lighting.light(list, lightFrame, isLit);
        this.#drawFloors(list, frame);
        this.#drawSprites(list, frame, isLit, false);
        if (isLit) this.#lighting.composite(list, lightFrame);
        this.#drawSprites(list, frame, isLit, true);
    }

    #drawFloors(list : DrawList, frame : ZsSimFrame) {
        const cells = frame.floorCells;
        const look = this.#lighting.ids.litLook;
        for (let i = 0; i < frame.floorCount; i++) {
            const cx = cells[i * NUMBERS_PER_FLOOR], cy = cells[i * NUMBERS_PER_FLOOR + 1];
            const held = this.#floors.get(chunkNumber(cx, cy))?.held ?? null;
            if (held === null) continue;
            list.sprite(held, cx * CHUNK_SIZE, cy * CHUNK_SIZE, CHUNK_SIZE, CHUNK_SIZE).look(look);
        }
    }

    #drawSprites(list : DrawList, frame : ZsSimFrame, isLit : boolean, isAdditivePass : boolean) {
        const numbers = frame.spriteNumbers;
        const ids = this.#lighting.ids;
        const blend = isAdditivePass ? Blend.ADD : Blend.NORMAL;
        for (let i = 0; i < frame.spriteCount; i++) {
            const at = i * FLOATS_PER_ZS_SPRITE;
            const kind = numbers[at + ZsSpriteAt.KIND];
            if (isAdditiveKind(kind) !== isAdditivePass) continue;
            const sprite = numbers[at + ZsSpriteAt.SPRITE];
            const picture = this.#pictures.pictureOf(textureOfSprite(sprite));
            if (picture === null) continue;
            const look = isLit && isInSightKind(kind) ? ids.inSightLook : ids.litLook;
            this.#drawSprite(list, numbers, at, sprite, picture, look, blend);
        }
    }

    #drawSprite(list : DrawList, f32 : Float32Array, at : number, spriteRef : number, picture : Picture, look : number, blend : Blend) {
        const rotation = f32[at + ZsSpriteAt.ROTATION];
        const width = f32[at + ZsSpriteAt.WIDTH], height = f32[at + ZsSpriteAt.HEIGHT];
        const middleX = f32[at + ZsSpriteAt.LEFT] + width / 2, middleY = f32[at + ZsSpriteAt.TOP] + height / 2;
        let x = f32[at + ZsSpriteAt.X] + middleX, y = f32[at + ZsSpriteAt.Y] + middleY;
        if (rotation !== UNTURNED) {
            const cos = Math.cos(rotation), sin = Math.sin(rotation);
            x = f32[at + ZsSpriteAt.X] + middleX * cos - middleY * sin;
            y = f32[at + ZsSpriteAt.Y] + middleX * sin + middleY * cos;
        }
        const sprite = list.sprite(picture, x - width / 2, y - height / 2, width, height).look(look);
        if (rotation !== UNTURNED) sprite.turn(rotation);
        if (blend !== Blend.NORMAL) sprite.blend(blend);
        const alpha = f32[at + ZsSpriteAt.ALPHA];
        if (alpha !== OPAQUE) sprite.alpha(alpha);
        const crop = this.#crop;
        if (this.#crops.cropOf(spriteRef, crop)) sprite.crop(crop.u0, crop.v0, crop.u1 - crop.u0, crop.v1 - crop.v0);
        if (f32[at + ZsSpriteAt.SHADE] === ZsShade.BLACK) sprite.tint(BLACK);
    }
}
