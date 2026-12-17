import { describe, expect, it } from 'vitest';
import { pictureRequest } from 'apparatus/client/paint/PictureRequest';
import { DataPicture } from 'apparatus/client/render/draw/DataPicture';
import { Texture } from 'apparatus/client/render/Texture';
import { NO_TEXTURE, SpritePictures } from './SpritePictures';

function described() {
    const texture = Texture.described(8, 8, 0, () => { throw new Error('Not painted in a test'); });
    return { texture, request: pictureRequest('art', []) };
}

describe('SpritePictures', () => {
    it('draws a described picture under its id, and nothing under an id not described', () => {
        const pictures = new SpritePictures();
        const sheet = described();
        pictures.describe(3, sheet);
        expect(pictures.pictureOf(3)).toBe(sheet.texture);
        expect(pictures.texture(3)).toBe(sheet.texture);
        expect(pictures.requestFor(3)).toBe(sheet.request);
        expect(pictures.pictureOf(4)).toBeNull();
    });

    it('draws no texture as one white pixel', () => {
        const white = new SpritePictures().pictureOf(NO_TEXTURE);
        expect(white).toBeInstanceOf(DataPicture);
        expect([...(white as DataPicture).pixels]).toEqual([255, 255, 255, 255]);
    });

    it('lists every described id, for the shell to wait on', () => {
        const pictures = new SpritePictures();
        pictures.describe(1, described());
        pictures.describe(5, described());
        expect(pictures.describedIds()).toEqual([1, 5]);
        expect(pictures.texture(NO_TEXTURE)).toBeNull();
    });
});
