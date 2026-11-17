import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChunkBitmaps } from './ChunkBitmaps';
import { TextureRegistry } from './TextureRegistry';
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

function fakeEngine(slotHolds : (slot : number, cx : number, cy : number) => boolean) {
    return { exports: { chunkBitmapReady: (slot : number, cx : number, cy : number) => slotHolds(slot, cx, cy) ? 1 : 0 } } as unknown as Engine;
}

async function startedBitmaps(slotHolds = (slot : number, cx : number, cy : number) => cx === slot && cy === 0) {
    const registry = new TextureRegistry();
    const owner = { release: vi.fn() };
    const bitmaps = new ChunkBitmaps(fakeEngine(slotHolds), registry, owner, 99);
    await bitmaps.start(fakeTileAtlas());
    return { bitmaps, registry, owner, worker: FakeWorker.latest };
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

    it('registers a painted chunk under its slot once the engine confirms the slot still holds it', async () => {
        const { bitmaps, registry, worker } = await startedBitmaps();
        bitmaps.request(3, 3, 0);
        const { bitmap, normals } = worker.reply(3, 3, 0);
        expect(registry.sourceOf(chunkTextureId(3))).toBe(bitmap);
        expect(registry.normalsOf(chunkTextureId(3))).toBe(normals);
        expect(bitmaps.pendingCount).toBe(0);
    });

    it('throws away a late bitmap for a chunk that has since left its slot, keeping the slot\'s own', async () => {
        const { bitmaps, registry, worker } = await startedBitmaps();
        bitmaps.request(3, 3, 0);
        const current = worker.reply(3, 3, 0);
        const stale = worker.reply(3, 50, 50);
        expect(registry.sourceOf(chunkTextureId(3))).toBe(current.bitmap);
        expect(stale.bitmap.close).toHaveBeenCalled();
        expect(stale.normals.close).toHaveBeenCalled();
    });

    it('frees a chunk\'s textures on the GPU and closes its bitmaps when it unloads', async () => {
        const { bitmaps, registry, owner, worker } = await startedBitmaps();
        bitmaps.request(3, 3, 0);
        const { bitmap, normals } = worker.reply(3, 3, 0);
        bitmaps.release(3);
        expect(owner.release).toHaveBeenCalledWith(bitmap);
        expect(owner.release).toHaveBeenCalledWith(normals);
        expect(bitmap.close).toHaveBeenCalled();
        expect(registry.sourceOf(chunkTextureId(3))).toBeNull();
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
