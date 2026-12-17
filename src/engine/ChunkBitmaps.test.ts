import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChunkBitmaps } from './ChunkBitmaps';
import { HeldPicture } from 'apparatus/client/render/draw/HeldPicture';
import { SpritePictures } from '../client/render/SpritePictures';
import { chunkTextureId } from './textureIds';
import type { Engine } from './Engine';
import type { WorldgenRequest, WorldgenResponse } from '../workers/worldgen';
import { fakeTileAtlas } from '../testing/worldFixtures';

class FakeWorker {
    static latest : FakeWorker;
    requests : WorldgenRequest[] = [];
    terminated = false;
    #listener : ((e : { data : WorldgenResponse }) => void) | null = null;

    constructor() {
        FakeWorker.latest = this;
    }

    addEventListener(type : string, listener : (e : { data : WorldgenResponse }) => void) {
        this.#listener = listener;
    }

    postMessage(request : WorldgenRequest) {
        this.requests.push(request);
    }

    terminate() {
        this.terminated = true;
    }

    reply(slot : number, cx : number, cy : number) {
        const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
        const normals = { close: vi.fn() } as unknown as ImageBitmap;
        this.#listener?.({ data: { slot, cx, cy, bitmap, normals } });
        return { bitmap, normals };
    }
}

class FakeHolder {
    held : { picture : ImageBitmap; plane : unknown; free : () => void; held : HeldPicture }[] = [];
    letGone : HeldPicture[] = [];

    hold(picture : ImageBitmap, free : () => void, plane : unknown) {
        const held = new HeldPicture(672, 672);
        this.held.push({ picture, plane, free, held });
        return held;
    }

    letGo(picture : HeldPicture) {
        this.letGone.push(picture);
    }
}

function fakeEngine(slotHolds : (slot : number, cx : number, cy : number) => boolean) {
    return { exports: { chunkBitmapReady: (slot : number, cx : number, cy : number) => slotHolds(slot, cx, cy) ? 1 : 0 } } as unknown as Engine;
}

async function startedBitmaps(slotHolds = (slot : number, cx : number, cy : number) => cx === slot && cy === 0) {
    const pictures = new SpritePictures();
    const holder = new FakeHolder();
    const bitmaps = new ChunkBitmaps(fakeEngine(slotHolds), pictures, holder, 99);
    await bitmaps.start(fakeTileAtlas());
    return { bitmaps, pictures, holder, worker: FakeWorker.latest };
}

beforeEach(() => {
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('createImageBitmap', async (source : unknown) => ({ source }));
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('ChunkBitmaps', () => {
    it('hands the worker the tile atlas, then asks it to paint each chunk with the world seed', async () => {
        const { bitmaps, worker } = await startedBitmaps();
        bitmaps.request(3, 3, 0);
        expect(worker.requests[0].type).toBe('atlas');
        expect(worker.requests[1]).toEqual({ type: 'chunk', seed: 99, slot: 3, cx: 3, cy: 0 });
        expect(bitmaps.pendingCount).toBe(1);
    });

    it('holds a painted chunk on the GPU, its normals as its plane, under its slot once the engine confirms the slot still holds it', async () => {
        const { bitmaps, pictures, holder, worker } = await startedBitmaps();
        bitmaps.request(3, 3, 0);
        const { bitmap, normals } = worker.reply(3, 3, 0);
        expect(holder.held[0].picture).toBe(bitmap);
        expect(holder.held[0].plane).toBe(normals);
        expect(pictures.pictureOf(chunkTextureId(3))).toBe(holder.held[0].held);
        expect(bitmaps.pendingCount).toBe(0);
        holder.held[0].free();
        expect(bitmap.close).toHaveBeenCalled();
        expect(normals.close).toHaveBeenCalled();
    });

    it('throws away a late bitmap for a chunk that has since left its slot, keeping the slot\'s own', async () => {
        const { bitmaps, pictures, holder, worker } = await startedBitmaps();
        bitmaps.request(3, 3, 0);
        worker.reply(3, 3, 0);
        const stale = worker.reply(3, 50, 50);
        expect(holder.held).toHaveLength(1);
        expect(pictures.pictureOf(chunkTextureId(3))).toBe(holder.held[0].held);
        expect(stale.bitmap.close).toHaveBeenCalled();
        expect(stale.normals.close).toHaveBeenCalled();
    });

    it('lets go of a chunk\'s picture on the GPU when it unloads', async () => {
        const { bitmaps, pictures, holder, worker } = await startedBitmaps();
        bitmaps.request(3, 3, 0);
        worker.reply(3, 3, 0);
        bitmaps.release(3);
        expect(holder.letGone).toEqual([holder.held[0].held]);
        expect(pictures.pictureOf(chunkTextureId(3))).toBeNull();
    });

    it('asks again for every loaded chunk once the GPU has lost what it held', async () => {
        const { bitmaps, holder, worker } = await startedBitmaps();
        bitmaps.request(3, 3, 0);
        worker.reply(3, 3, 0);
        bitmaps.requestAllAgain();
        expect(holder.letGone).toEqual([holder.held[0].held]);
        expect(worker.requests[2]).toEqual({ type: 'chunk', seed: 99, slot: 3, cx: 3, cy: 0 });
    });

    it('waits until every requested chunk has been painted', async () => {
        const { bitmaps, worker } = await startedBitmaps();
        bitmaps.request(1, 1, 0);
        bitmaps.request(2, 2, 0);
        let isIdle = false;
        void bitmaps.whenIdle().then(() => {
            isIdle = true;
        });
        worker.reply(1, 1, 0);
        await Promise.resolve();
        expect(isIdle).toBe(false);
        worker.reply(2, 2, 0);
        await Promise.resolve();
        expect(isIdle).toBe(true);
    });

    it('stops its worker', async () => {
        const { bitmaps, worker } = await startedBitmaps();
        bitmaps.stop();
        expect(worker.terminated).toBe(true);
    });
});
