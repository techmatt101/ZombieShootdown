import type { PictureRequest } from 'apparatus/client/paint/PictureRequest';
import { DataPicture } from 'apparatus/client/render/draw/DataPicture';
import type { Picture } from 'apparatus/client/render/draw/DrawList';
import type { HeldPicture } from 'apparatus/client/render/draw/HeldPicture';
import type { Texture, TextureLookup } from 'apparatus/client/render/Texture';
import { MAX_TEXTURES, NO_TEXTURE } from '../../engine/textureIds';

const OPAQUE_WHITE = 255;

export interface DescribedPicture {
    readonly texture : Texture;
    readonly request : PictureRequest;
}

function whitePixel() {
    const white = new DataPicture(1, 1);
    white.pixels.fill(OPAQUE_WHITE);
    white.changed();
    return white;
}

export class SpritePictures implements TextureLookup {
    readonly #pictures : (Picture | null)[] = Array.from({ length: MAX_TEXTURES }, () => null);
    readonly #textures : (Texture | null)[] = Array.from({ length: MAX_TEXTURES }, () => null);
    readonly #requests : (PictureRequest | null)[] = Array.from({ length: MAX_TEXTURES }, () => null);
    readonly #described : number[] = [];
    readonly #white = whitePixel();

    describe(id : number, described : DescribedPicture) {
        this.#pictures[id] = described.texture;
        this.#textures[id] = described.texture;
        this.#requests[id] = described.request;
        this.#described.push(id);
    }

    hold(id : number, held : HeldPicture) {
        this.#pictures[id] = held;
    }

    letGo(id : number) : Picture | null {
        const picture = this.#pictures[id];
        this.#pictures[id] = null;
        return picture;
    }

    pictureOf(id : number) : Picture | null {
        return id === NO_TEXTURE ? this.#white : this.#pictures[id];
    }

    texture(sprite : number) : Texture | null {
        return sprite < 0 ? null : this.#textures[sprite];
    }

    requestFor(sprite : number) : PictureRequest | null {
        return sprite < 0 ? null : this.#requests[sprite];
    }

    describedTextures() : Texture[] {
        const textures : Texture[] = [];
        for (let i = 0; i < this.#described.length; i++) {
            textures.push(this.#textures[this.#described[i]]!);
        }
        return textures;
    }
}
