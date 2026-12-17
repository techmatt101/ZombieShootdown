import { describe, expect, it } from 'vitest';
import type { DataPicture } from 'apparatus/client/render/draw/DataPicture';
import { MaskPictures } from './MaskPictures';

const SIZE = 4;
const MASK_OFFSET = 16;
const EVICTION_CHECK = 60;
const KEPT_FRAMES = 300;

class RecordingOwner {
    readonly lettingGo : DataPicture[] = [];

    letGo(picture : DataPicture) {
        this.lettingGo.push(picture);
    }
}

function endFrames(masks : MaskPictures, count : number) {
    for (let i = 0; i < count; i++) masks.endFrame();
}

describe('MaskPictures', () => {
    it('gives one picture per mask id, reading the mask straight from memory at its version', () => {
        const masks = new MaskPictures(SIZE, new RecordingOwner());
        const memory = new Uint8Array(64);
        memory[MASK_OFFSET] = 200;
        const mask = masks.maskOf(7, 3, memory, MASK_OFFSET);
        expect(masks.maskOf(7, 4, memory, MASK_OFFSET)).toBe(mask);
        expect(mask.version).toBe(4);
        expect(mask.readPixels().length).toBe(SIZE * SIZE);
        expect(mask.readPixels()[0]).toBe(200);
        expect(masks.maskOf(8, 1, memory, MASK_OFFSET + SIZE * SIZE)).not.toBe(mask);
        expect(masks.count).toBe(2);
    });

    it('keeps reading the same view until memory grows or the mask moves', () => {
        const masks = new MaskPictures(SIZE, new RecordingOwner());
        const memory = new Uint8Array(64);
        const mask = masks.maskOf(1, 1, memory, MASK_OFFSET);
        const view = mask.readPixels();
        masks.maskOf(1, 2, memory, MASK_OFFSET);
        expect(mask.readPixels()).toBe(view);
        const grown = new Uint8Array(128);
        grown[MASK_OFFSET] = 9;
        masks.maskOf(1, 3, grown, MASK_OFFSET);
        expect(mask.readPixels()).not.toBe(view);
        expect(mask.readPixels()[0]).toBe(9);
    });

    it('lets go of a mask left unused for longer than it keeps one', () => {
        const owner = new RecordingOwner();
        const masks = new MaskPictures(SIZE, owner);
        const memory = new Uint8Array(64);
        const forgotten = masks.maskOf(1, 1, memory, MASK_OFFSET);
        masks.maskOf(2, 1, memory, MASK_OFFSET);
        for (let frame = 0; frame < KEPT_FRAMES + EVICTION_CHECK; frame++) {
            masks.maskOf(2, 1, memory, MASK_OFFSET);
            masks.endFrame();
        }
        expect(owner.lettingGo).toEqual([forgotten]);
        expect(masks.count).toBe(1);
        endFrames(masks, KEPT_FRAMES + EVICTION_CHECK);
        expect(masks.count).toBe(0);
    });
});
