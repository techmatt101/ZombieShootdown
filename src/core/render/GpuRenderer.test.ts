import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GpuRenderer } from './GpuRenderer';
import { SpriteKind } from './gpu/FrameData';
import { fakeGpu, stubGpuGlobals } from '../../testing/fakeGpu';
import { FakeTextures, MEMORY_SIZE, fakeFrame, type FrameSpec } from '../../testing/fakeFrame';

vi.mock('../../lib/assets', () => ({ loadImage: () => Promise.resolve({ width: 100, height: 100 }) }));

beforeEach(() => {
    stubGpuGlobals();
});

const LIT = true;
const UNLIT = false;
const TRIANGLE_FAN_VERTICES = 9;

async function readyRenderer(canvas = { width: 1200, height: 600 }) {
    const gpu = fakeGpu(canvas);
    const renderer = new GpuRenderer();
    await renderer.init(gpu.gpu, MEMORY_SIZE);
    const textures = new FakeTextures();
    const paint = (spec : FrameSpec = {}, isLit = LIT) => renderer.paint(fakeFrame(spec), textures, isLit);
    return { renderer, gpu, textures, paint };
}

function lightPassDraws(gpu : ReturnType<typeof fakeGpu>) {
    return gpu.draws.filter((draw) => draw.pass === 'light').map((draw) => `${draw.pipeline}@${draw.stencilReference}`);
}

describe('GpuRenderer', () => {
    it('paints nothing until the GPU is ready', () => {
        const renderer = new GpuRenderer();
        expect(() => renderer.paint(fakeFrame({ sprites: [{}] }), new FakeTextures(), LIT)).not.toThrow();
        expect(renderer.drawCalls).toBe(0);
    });

    it('lights then softens the light, then draws sprites, darkness, warm glow and additive sprites', async () => {
        const { renderer, gpu, paint } = await readyRenderer();
        paint({
            lights: [{ isSight: true }, { glow: 0.5 }],
            memory: [{ id: 1, version: 1 }],
            sprites: [{ texture: 1 }, { texture: 2, kind: SpriteKind.SCENE_IN_SIGHT }, { texture: 3, kind: SpriteKind.ADDITIVE }],
        });
        expect(gpu.draws.map((draw) => `${draw.pass}:${draw.pipeline}`)).toEqual([
            'light:memory',
            'light:brightness',
            'light:brightness',
            'light:glow',
            'blur across:blur across',
            'blur down:blur down',
            'scene:sprite',
            'scene:sprite in sight',
            'scene:shade',
            'scene:warm glow',
            'scene:sprite additive',
        ]);
        expect(renderer.drawCalls).toBe(11);
    });

    it('adds lights up in float targets, so overlapping lights keep brightening instead of clipping', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ isSight: true }] });
        const lightTargets = gpu.textures.filter((texture) => ['light', 'shadow blur', 'soft light'].includes(texture.label.replace(/ glow$/, '')));
        expect(lightTargets.length).toBe(6);
        for (let i = 0; i < lightTargets.length; i++) {
            expect(lightTargets[i].format).toBe('rgba16float');
        }
        const brightness = gpu.pipelines.find((pipeline) => pipeline.label === 'brightness')!;
        expect(brightness.fragment?.targets).toMatchObject([{ format: 'rgba16float' }, { format: 'rgba16float' }]);
    });

    it('shades the scene with a doubling multiply, so tone-mapped light can brighten past a sprite\'s own colour', async () => {
        const { gpu } = await readyRenderer();
        const shade = gpu.pipelines.find((pipeline) => pipeline.label === 'shade')!;
        const target = [...shade.fragment!.targets][0]!;
        expect(target.blend?.color).toEqual({ srcFactor: 'dst', dstFactor: 'src' });
        const constants = shade.fragment!.constants!;
        expect(Object.keys(constants).sort()).toEqual(['brightestLighting', 'contrast', 'exposure', 'outOfViewLighting', 'rememberedBrightness']);
        expect(constants.brightestLighting).toBeGreaterThan(1);
        expect(constants.brightestLighting).toBeLessThanOrEqual(2);
        expect(constants.contrast).toBeGreaterThan(1);
    });

    it('gives the warm glow the same contrast, and only the constants its shader uses', async () => {
        const { gpu } = await readyRenderer();
        const shade = gpu.pipelines.find((pipeline) => pipeline.label === 'shade')!;
        const warmGlow = gpu.pipelines.find((pipeline) => pipeline.label === 'warm glow')!;
        expect(warmGlow.fragment?.constants).toEqual({
            outOfViewLighting: shade.fragment!.constants!.outOfViewLighting,
            contrast: shade.fragment!.constants!.contrast,
        });
    });

    it('marks each light\'s shadows in the stencil just before that light is drawn', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ shadowVertices: 48 }, { shadowVertices: 96 }] });
        expect(lightPassDraws(gpu)).toEqual(['shadow@1', 'brightness@1', 'shadow@2', 'brightness@2']);
        const shadows = gpu.draws.filter((draw) => draw.pipeline === 'shadow');
        expect(shadows.map((draw) => [draw.vertexCount, draw.firstVertex])).toEqual([[48, 0], [96, 48]]);
        expect(gpu.draws.every((draw) => draw.pass !== 'light' || draw.hasStencil)).toBe(true);
    });

    it('draws no shadows for lights that have none', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ isSight: true }, {}] });
        expect(lightPassDraws(gpu)).toEqual(['brightness@1', 'brightness@2']);
    });

    it('marks shadows in the stencil without colour, and only lets light through where its own mark is missing', async () => {
        const { gpu } = await readyRenderer();
        const pipeline = (label : string) => gpu.pipelines.find((candidate) => candidate.label === label)!;
        const shadow = pipeline('shadow'), brightness = pipeline('brightness'), glow = pipeline('glow'), memory = pipeline('memory');
        expect([...shadow.fragment!.targets].map((target) => target?.writeMask)).toEqual([0, 0]);
        expect(shadow.depthStencil).toMatchObject({ format: 'stencil8', stencilFront: { compare: 'always', passOp: 'replace' } });
        expect(brightness.depthStencil).toMatchObject({ format: 'stencil8', stencilFront: { compare: 'not-equal', passOp: 'keep' } });
        expect(glow.depthStencil).toEqual({ format: 'stencil8' });
        expect(memory.depthStencil).toEqual({ format: 'stencil8' });
    });

    it('skips the warm glow when no light glows', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ isSight: true }] });
        expect(gpu.pipelinesDrawn()).not.toContain('glow');
        expect(gpu.pipelinesDrawn()).not.toContain('warm glow');
    });

    it('hands the shaders the engine\'s lights exactly as written, sight flags, colours and all', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ isSight: true, radius: 1400 }, { colour: [0.25, 1, 0.5], glow: 0.5 }] });
        const lights = gpu.lastWriteTo('lights');
        const floatsPerLight = 20, sightFlag = 11;
        expect(lights.length).toBe(2 * floatsPerLight);
        expect([lights[sightFlag], lights[floatsPerLight + sightFlag]]).toEqual([1, 0]);
        expect(lights[2]).toBe(1400);
        expect(lights.slice(floatsPerLight + 4, floatsPerLight + 8)).toEqual([0.25, 1, 0.5, 0.5]);
    });

    it('softens shadows more the further they are from the player, by the same world distance at any zoom', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ focusX: 100, focusY: 50 });
        const [, , , softestDistance, , , , , , , near, far] = gpu.lastWriteTo('camera');
        expect(far).toBeGreaterThan(near);
        expect(softestDistance).toBeGreaterThan(0);
        paint({ focusX: 100, focusY: 50, zoom: 2 });
        expect(gpu.lastWriteTo('camera').slice(8, 12)).toEqual([100, 50, near * 2, far * 2]);
    });

    it('places the view on whole world pixels', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ viewLeft: -600.7, viewTop: 20.4, zoom: 1.5 });
        expect(gpu.lastWriteTo('camera').slice(0, 3)).toEqual([-600, 20, 1.5]);
    });

    it('draws each light as its own fan, tagged with the light it belongs to', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{}, { x: 5, y: 5 }] });
        const brightness = gpu.draws.filter((draw) => draw.pipeline === 'brightness');
        expect(brightness.map(({ vertexCount, firstVertex, firstInstance }) => ({ vertexCount, firstVertex, firstInstance }))).toEqual([
            { vertexCount: TRIANGLE_FAN_VERTICES, firstVertex: 0, firstInstance: 0 },
            { vertexCount: TRIANGLE_FAN_VERTICES, firstVertex: TRIANGLE_FAN_VERTICES, firstInstance: 1 },
        ]);
    });

    it('skips a light whose fan is empty', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ fanVertices: 0 }, {}] });
        expect(gpu.draws.filter((draw) => draw.pipeline === 'brightness').map((draw) => draw.firstInstance)).toEqual([1]);
    });

    it('draws everything in plain view without lighting', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({
            sprites: [{ texture: 1 }, { texture: 2, kind: SpriteKind.SCENE_IN_SIGHT }, { texture: 3, kind: SpriteKind.ADDITIVE }, { texture: 4, kind: SpriteKind.ADDITIVE_IN_SIGHT }],
            lights: [{ isSight: true }],
        }, UNLIT);
        expect(gpu.pipelinesDrawn()).toEqual(['sprite', 'sprite', 'sprite additive', 'sprite additive']);
        expect(gpu.lastWriteTo('camera')[12]).toBe(0);
    });

    it('adds glowing eyes after the darkness, faded by sight like the zombie wearing them', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ isSight: true }], sprites: [{ texture: 1, kind: SpriteKind.SCENE_IN_SIGHT }, { texture: 2, kind: SpriteKind.ADDITIVE_IN_SIGHT }] });
        const sceneDraws = gpu.draws.filter((draw) => draw.pass === 'scene').map((draw) => draw.pipeline);
        expect(sceneDraws).toEqual(['sprite in sight', 'shade', 'sprite additive in sight']);
        const pipeline = gpu.pipelines.find((candidate) => candidate.label === 'sprite additive in sight')!;
        expect(pipeline.fragment?.entryPoint).toBe('fragmentInSight');
        expect([...pipeline.fragment!.targets][0]?.blend?.color).toEqual({ srcFactor: 'one', dstFactor: 'one' });
    });

    it('draws a run of sprites sharing a texture in one call, starting at the run\'s first sprite', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ sprites: [{ texture: 1 }, { texture: 1 }, { texture: 1 }, { texture: -1 }] }, UNLIT);
        expect(gpu.draws.map((draw) => [draw.instanceCount, draw.firstInstance])).toEqual([[3, 0], [1, 3]]);
    });

    it('uploads all the frame\'s sprites at once', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ sprites: [{ texture: 1 }, { texture: 2 }] }, UNLIT);
        expect(gpu.lastWriteTo('sprites').length).toBe(32);
    });

    it('uploads each texture once, and frees it when released', async () => {
        const { renderer, gpu, textures, paint } = await readyRenderer();
        paint({ sprites: [{ texture: 1 }] }, UNLIT);
        paint({ sprites: [{ texture: 1 }] }, UNLIT);
        expect(gpu.writesTo('sprite')).toBe(1);
        renderer.release(textures.sourceOf(1)!);
        const spriteTextures = gpu.textures.filter((texture) => texture.label === 'sprite');
        expect(spriteTextures.map((texture) => texture.isDestroyed)).toEqual([true]);
        paint({ sprites: [{ texture: 1 }] }, UNLIT);
        expect(gpu.writesTo('sprite')).toBe(2);
    });

    it('uploads a sprite\'s normal map once, without premultiplying it, alongside its colours', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ sprites: [{ texture: 1, normals: true }, { texture: 1, normals: true }] }, UNLIT);
        paint({ sprites: [{ texture: 1, normals: true }, { texture: 1, normals: true }] }, UNLIT);
        expect(gpu.uploadsTo('normals').map((upload) => upload.isPremultiplied)).toEqual([false]);
        expect(gpu.uploadsTo('sprite').map((upload) => upload.isPremultiplied)).toEqual([true]);
        expect(gpu.draws.at(-1)?.instanceCount).toBe(2);
    });

    it('frees a normal map texture when it is released', async () => {
        const { renderer, gpu, textures, paint } = await readyRenderer();
        paint({ sprites: [{ texture: 1, normals: true }] }, UNLIT);
        renderer.release(textures.normalsOf(1)!);
        const normalTextures = gpu.textures.filter((texture) => texture.label === 'normals');
        expect(normalTextures.map((texture) => texture.isDestroyed)).toEqual([true]);
    });

    it('uploads light fans only when the engine rebuilds them', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ isSight: true }], fanVersion: 1 });
        paint({ lights: [{ isSight: true }], fanVersion: 1 });
        expect(gpu.writesTo('light fans')).toBe(1);
        paint({ lights: [{ isSight: true }, {}], fanVersion: 2 });
        expect(gpu.writesTo('light fans')).toBe(2);
    });

    it('uploads shadows every frame they are cast', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ shadowVertices: 48 }] });
        paint({ lights: [{ shadowVertices: 48 }] });
        paint({ lights: [{}] });
        expect(gpu.writesTo('shadows')).toBe(2);
    });

    it('uploads a remembered chunk only when what was seen there changes', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ memory: [{ id: 7, version: 1 }] });
        paint({ memory: [{ id: 7, version: 1 }] });
        expect(gpu.writesTo('map memory')).toBe(1);
        paint({ memory: [{ id: 7, version: 2 }] });
        expect(gpu.writesTo('map memory')).toBe(2);
        paint({ memory: [{ id: 8, version: 2 }] });
        expect(gpu.writesTo('map memory')).toBe(3);
    });

    it('rebuilds its light targets when the canvas is resized, blurring at half resolution', async () => {
        const canvas = { width: 1200, height: 600 };
        const { gpu, paint } = await readyRenderer(canvas);
        paint();
        paint();
        const targets = (label : string) => gpu.textures.filter((texture) => texture.label === label);
        expect(targets('light').map((texture) => texture.size)).toEqual([[1200, 600]]);
        expect(targets('soft light').map((texture) => texture.size)).toEqual([[600, 300]]);
        canvas.width = 1921;
        paint();
        expect(targets('light').map((texture) => texture.isDestroyed)).toEqual([true, false]);
        expect(targets('shadow blur').map((texture) => texture.isDestroyed)).toEqual([true, false]);
        expect(targets('soft light').at(-1)?.size).toEqual([961, 300]);
    });

    it('frees everything it made and lets go of the canvas when disposed, leaving the shared device alive', async () => {
        const { renderer, gpu, paint } = await readyRenderer();
        paint({ sprites: [{ texture: 1 }] });
        renderer.dispose();
        expect(gpu.textures.every((texture) => texture.isDestroyed)).toBe(true);
        expect(gpu.isUnconfigured).toBe(true);
        paint();
        expect(renderer.isReady).toBe(false);
    });

    it('never starts painting if disposed while still loading', async () => {
        const gpu = fakeGpu();
        const renderer = new GpuRenderer();
        const loading = renderer.init(gpu.gpu, MEMORY_SIZE);
        renderer.dispose();
        await loading;
        expect(renderer.isReady).toBe(false);
        expect(gpu.textures.length).toBe(0);
    });

    it('tells the sprite shaders how many lights to shade normals with', async () => {
        const { gpu, paint } = await readyRenderer();
        paint({ lights: [{ isSight: true }, {}] });
        const [lightCount, normalStrength, lightHeight] = gpu.lastWriteTo('camera').slice(12, 15);
        expect(lightCount).toBe(2);
        expect(normalStrength).toBeGreaterThan(0);
        expect(lightHeight).toBeGreaterThan(0);
    });
});
