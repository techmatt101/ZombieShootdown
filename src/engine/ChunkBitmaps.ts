import type { Engine } from './Engine';
import type { TextureRegistry } from './TextureRegistry';
import { chunkTextureId } from './textureIds';
import type { WorldgenRequest, WorldgenResponse } from '../workers/worldgen';
import type { TileAtlas } from '../world/tileAtlas';
import type { TextureSource } from '../lib/Texture';

const NORMALS_AS_STORED : ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };

export interface TextureOwner {
    release(source : TextureSource) : void;
}

function close(source : TextureSource | null) {
    if (source !== null && 'close' in source) {
        source.close();
    }
}

export class ChunkBitmaps {
    #engine : Engine;
    #registry : TextureRegistry;
    #owner : TextureOwner;
    #seed : number;
    #worker : Worker | null = null;
    #pending = 0;
    #idleWaiters : Array<() => void> = [];

    constructor(engine : Engine, registry : TextureRegistry, owner : TextureOwner, seed : number) {
        this.#engine = engine;
        this.#registry = registry;
        this.#owner = owner;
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
        const request : WorldgenRequest = { type: 'chunk', seed: this.#seed, slot, cx, cy };
        worker.postMessage(request);
    }

    release(slot : number) {
        const { source, normals } = this.#registry.take(chunkTextureId(slot));
        if (source !== null) {
            this.#owner.release(source);
            close(source);
        }
        if (normals !== null) {
            this.#owner.release(normals);
            close(normals);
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

    #onRendered({ slot, cx, cy, bitmap, normals } : WorldgenResponse) {
        this.#pending = Math.max(0, this.#pending - 1);
        if (this.#engine.exports.chunkBitmapReady(slot, cx, cy) === 0) {
            bitmap.close();
            normals.close();
        } else {
            this.release(slot);
            this.#registry.set(chunkTextureId(slot), bitmap, normals);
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
