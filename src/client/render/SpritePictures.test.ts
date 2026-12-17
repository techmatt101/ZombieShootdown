import { describe, expect, it } from 'vitest';
import { pictureRequest } from 'apparatus/client/paint/PictureRequest';
import { DataPicture } from 'apparatus/client/render/draw/DataPicture';
import { HeldPicture } from 'apparatus/client/render/draw/HeldPicture';
import { Texture } from 'apparatus/client/render/Texture';
import { NO_TEXTURE } from '../../engine/textureIds';
import { SpritePictures } from './SpritePictures';

function described() {
    const texture = Texture.described(8, 8, 0, () => { throw new Error('Not painted in a test'); });
    return { texture, request: pictureRequest('art', []) };
}

describe('SpritePictures', () => {
    it('draws a described picture under its id until a held one takes its place, and nothing once let go of', () => {
        const pictures = new SpritePictures();
        const sheet = described();
        pictures.describe(3, sheet);
        expect(pictures.pictureOf(3)).toBe(sheet.texture);
        expect(pictures.texture(3)).toBe(sheet.texture);
        expect(pictures.requestFor(3)).toBe(sheet.request);
        const held = new HeldPicture(8, 8);
        pictures.hold(3, held);
        expect(pictures.pictureOf(3)).toBe(held);
        expect(pictures.letGo(3)).toBe(held);
        expect(pictures.pictureOf(3)).toBeNull();
        expect(pictures.pictureOf(4)).toBeNull();
    });

    it('draws no texture as one white pixel', () => {
        const white = new SpritePictures().pictureOf(NO_TEXTURE);
        expect(white).toBeInstanceOf(DataPicture);
        expect([...(white as DataPicture).pixels]).toEqual([255, 255, 255, 255]);
    });

    it('lists every described texture, for waiting on them all', () => {
        const pictures = new SpritePictures();
        const first = described(), second = described();
        pictures.describe(1, first);
        pictures.describe(5, second);
        expect(pictures.describedTextures()).toEqual([first.texture, second.texture]);
        expect(pictures.texture(NO_TEXTURE)).toBeNull();
    });
});
