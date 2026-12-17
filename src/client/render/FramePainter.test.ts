import { describe, expect, it } from 'vitest';
import { DrawList } from 'apparatus/client/render/draw/DrawList';
import type { PlaneSource } from 'apparatus/client/render/Texture';
import { drawLog } from 'apparatus/client/testing/drawLog';
import { HdrLighting } from 'apparatus/lighting/client/HdrLighting';
import { FLOATS_PER_SPRITE, SpriteKind, type FrameData } from '../../engine/FrameData';
import { NO_TEXTURE } from '../../engine/textureIds';
import { fakeFrame } from '../../testing/fakeFrame';
import { LIGHTING_TASTE, ZsLook, ZsStep } from '../shell/zsShell';
import { EngineLightFrame } from './EngineLightFrame';
import { FramePainter } from './FramePainter';
import { MaskPictures } from './MaskPictures';
import { SpritePictures } from './SpritePictures';
import { ZsFrame } from './ZsFrame';

const WHITE = 'e3160fb1';
const FALLOFF = { width: 64, height: 64 } as unknown as PlaneSource;
const IDS = { lightStep: ZsStep.LIGHT, compositeStep: ZsStep.COMPOSITE, litLook: ZsLook.LIT, inSightLook: ZsLook.IN_SIGHT };

enum Placed {
    X = 0,
    Y = 1,
    ROTATION = 2,
    LEFT = 4,
    U1 = 10,
    GREEN = 13,
    ALPHA = 15,
}

function painterOf() {
    const masks = new MaskPictures(4, { letGo: () => {} });
    return new FramePainter(new HdrLighting(LIGHTING_TASTE, FALLOFF, IDS), new SpritePictures(), new EngineLightFrame(masks));
}

function drawn(painter : FramePainter, data : FrameData) {
    const frame = new ZsFrame();
    frame.show(data, 0);
    const list = new DrawList();
    painter.draw(list, null, frame);
    return drawLog(list);
}

function sprites() {
    return fakeFrame({
        sprites: [{ texture: NO_TEXTURE }, { texture: NO_TEXTURE, kind: SpriteKind.ADDITIVE }, { texture: NO_TEXTURE, kind: SpriteKind.SCENE_IN_SIGHT }],
        lights: [{ isSight: true }],
        viewLeft: -100.75,
        viewTop: -50.5,
    });
}

function placed(data : FrameData, sprite : number, at : Placed, value : number) {
    data.f32[data.spriteOffset + sprite * FLOATS_PER_SPRITE + at] = value;
}

describe('FramePainter', () => {
    it('draws the light, the scene sprites, the composite, then the added sprites, in whole pixels of the view', () => {
        expect(drawn(painterOf(), sprites())).toEqual([
            'space world 1,0,0,1,100,50',
            `custom ${ZsStep.LIGHT} hdr light 1 lights, 9 fan and 0 shadow vertices, 0 remembered, glow false`,
            `sprite data 1x1 ${WHITE} -20,-20,40,40 look=${ZsLook.LIT}`,
            `sprite data 1x1 ${WHITE} -20,-20,40,40 look=${ZsLook.IN_SIGHT}`,
            `custom ${ZsStep.COMPOSITE} hdr composite, glow false`,
            `sprite data 1x1 ${WHITE} -20,-20,40,40 look=${ZsLook.LIT} b=add`,
        ]);
    });

    it('draws every sprite by the lit look with no composite when lighting is off', () => {
        const painter = painterOf();
        painter.isLit = false;
        expect(drawn(painter, sprites())).toEqual([
            'space world 1,0,0,1,100,50',
            `custom ${ZsStep.LIGHT} hdr light off`,
            `sprite data 1x1 ${WHITE} -20,-20,40,40 look=${ZsLook.LIT}`,
            `sprite data 1x1 ${WHITE} -20,-20,40,40 look=${ZsLook.LIT}`,
            `sprite data 1x1 ${WHITE} -20,-20,40,40 look=${ZsLook.LIT} b=add`,
        ]);
    });

    it('turns a sprite about its own middle, and keeps its crop, fade and tint', () => {
        const data = fakeFrame({ sprites: [{ texture: NO_TEXTURE }] });
        placed(data, 0, Placed.X, 30);
        placed(data, 0, Placed.Y, 10);
        placed(data, 0, Placed.ROTATION, Math.PI / 2);
        placed(data, 0, Placed.LEFT, 0);
        placed(data, 0, Placed.U1, 0.5);
        placed(data, 0, Placed.GREEN, 0);
        placed(data, 0, Placed.ALPHA, 0.5);
        expect(drawn(painterOf(), data)[2]).toBe(`sprite data 1x1 ${WHITE} 10,10,40,40 turn=1.5708 crop=0,0,0.5,1 look=${ZsLook.LIT} tint=#ff00ff a=0.5`);
    });

    it('skips a run whose picture is not there yet', () => {
        const data = fakeFrame({ sprites: [{ texture: 3 }, { texture: NO_TEXTURE }] });
        expect(drawn(painterOf(), data).filter((line) => line.startsWith('sprite'))).toHaveLength(1);
    });
});
