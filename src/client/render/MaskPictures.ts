import { DataFormat, DataPicture } from 'apparatus/client/render/draw/DataPicture';

const EVICT_AFTER_UNUSED_FRAMES = 300;
const EVICTION_INTERVAL_FRAMES = 60;

export interface MaskOwner {
    letGo(picture : DataPicture) : void;
}

class MaskEntry {
    readonly picture : DataPicture;
    pixels : Uint8Array;
    version = -1;
    lastUsedFrame = 0;

    constructor(size : number) {
        this.pixels = new Uint8Array(0);
        this.picture = new DataPicture(size, size, { format: DataFormat.R8, pixels: () => this.pixels, version: () => this.version });
    }
}

export class MaskPictures {
    readonly #size : number;
    readonly #owner : MaskOwner;
    readonly #entries = new Map<number, MaskEntry>();
    #frame = 0;

    constructor(size : number, owner : MaskOwner) {
        this.#size = size;
        this.#owner = owner;
    }

    get count() {
        return this.#entries.size;
    }

    maskOf(id : number, version : number, memory : Uint8Array, maskOffset : number) : DataPicture {
        let entry = this.#entries.get(id);
        if (entry === undefined) {
            entry = new MaskEntry(this.#size);
            this.#entries.set(id, entry);
        }
        const pixels = entry.pixels;
        if (pixels.buffer !== memory.buffer || pixels.byteOffset !== maskOffset) {
            entry.pixels = new Uint8Array(memory.buffer, maskOffset, this.#size * this.#size);
        }
        entry.version = version;
        entry.lastUsedFrame = this.#frame;
        return entry.picture;
    }

    endFrame() {
        this.#frame++;
        if (this.#frame % EVICTION_INTERVAL_FRAMES !== 0) return;
        for (const [id, entry] of this.#entries) {
            if (this.#frame - entry.lastUsedFrame > EVICT_AFTER_UNUSED_FRAMES) {
                this.#owner.letGo(entry.picture);
                this.#entries.delete(id);
            }
        }
    }
}
