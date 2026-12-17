import { HeldPicture } from 'apparatus/client/render/draw/HeldPicture';
import type { PlaneSource } from 'apparatus/client/render/Texture';
import type { Engine } from './Engine';
import { chunkTextureId } from './textureIds';
import type { WorldgenRequest, WorldgenResponse } from '../workers/worldgen';
import type { TileAtlas } from '../world/tileAtlas';
import type { SpritePictures } from '../client/render/SpritePictures';

const NORMALS_AS_STORED : ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };

export interface FloorHolder {
    hold(picture : ImageBitmap, free : () => void, plane : PlaneSource) : HeldPicture;
    letGo(picture : HeldPicture) : void;
}

interface LoadedChunk {
    cx : number;
    cy : number;
}

export class ChunkBitmaps {
    #engine : Engine;
    #pictures : SpritePictures;
    #holder : FloorHolder;
    #seed : number;
    #worker : Worker | null = null;
    #pending = 0;
    #idleWaiters : Array<() => void> = [];
    #loaded = new Map<number, LoadedChunk>();

    constructor(engine : Engine, pictures : SpritePictures, holder : FloorHolder, seed : number) {
        this.#engine = engine;
        this.#pictures = pictures;
        this.#holder = holder;
        this.#seed = seed;
    }

    get pendingCount() {
        return this.#pending;
    }

    async start(atlas : TileAtlas) {
        const worker = new Worker(new URL('../workers/worldgen.ts', import.meta.url), { type: 'module' });
        worker.addEventListener('message', (e : MessageEvent<WorldgenResponse>) => this.#onRendered(e.data));
        const colours = await createImageBitmap(atlas.colours);
        const turnedNormals : ImageBitmap[] = [];
        for (let i = 0; i < atlas.turnedNormals.length; i++) {
            turnedNormals.push(await createImageBitmap(atlas.turnedNormals[i], NORMALS_AS_STORED));
        }
        const request : WorldgenRequest = { type: 'atlas', atlas: { colours, turnedNormals } };
        worker.postMessage(request, [colours, ...turnedNormals]);
        this.#worker = worker;
    }

    request(slot : number, cx : number, cy : number) {
        const worker = this.#worker;
        if (worker === null) return;
        this.#pending++;
        this.#loaded.set(slot, { cx, cy });
        const request : WorldgenRequest = { type: 'chunk', seed: this.#seed, slot, cx, cy };
        worker.postMessage(request);
    }

    release(slot : number) {
        this.#loaded.delete(slot);
        this.#letGo(slot);
    }

    requestAllAgain() {
        for (const [slot, chunk] of this.#loaded) {
            this.#letGo(slot);
            this.request(slot, chunk.cx, chunk.cy);
        }
    }

    whenIdle() : Promise<void> {
        if (this.#pending === 0) return Promise.resolve();
        return new Promise((resolve) => this.#idleWaiters.push(resolve));
    }

    stop() {
        this.#worker?.terminate();
        this.#worker = null;
        this.#pending = 0;
    }

    #letGo(slot : number) {
        const held = this.#pictures.letGo(chunkTextureId(slot));
        if (held instanceof HeldPicture) {
            this.#holder.letGo(held);
        }
    }

    #onRendered({ slot, cx, cy, bitmap, normals } : WorldgenResponse) {
        this.#pending = Math.max(0, this.#pending - 1);
        if (this.#engine.exports.chunkBitmapReady(slot, cx, cy) === 0) {
            bitmap.close();
            normals.close();
        } else {
            this.#letGo(slot);
            this.#pictures.hold(chunkTextureId(slot), this.#holder.hold(bitmap, () => {
                bitmap.close();
                normals.close();
            }, normals));
        }
        if (this.#pending === 0) {
            const waiters = this.#idleWaiters;
            this.#idleWaiters = [];
            for (let i = 0; i < waiters.length; i++) {
                waiters[i]();
            }
        }
    }
}
