import { WorkerPainter } from 'apparatus/client/paint/WorkerPainter';
import { rgb } from 'apparatus/client/render/draw/colour';
import { GpuExecutor } from 'apparatus/client/render/gpu/GpuExecutor';
import type { GreyLook } from 'apparatus/client/render/gpu/GreyLook';
import { RendererLook } from 'apparatus/client/render/RendererLook';
import { spriteResolution } from 'apparatus/client/render/resolution';
import { GameShell, type ShellGame, type ShellView } from 'apparatus/client/shell/GameShell';
import { HdrLighting, type HdrLightingOptions } from 'apparatus/lighting/client/HdrLighting';
import type { PictureGate } from 'apparatus/client/render/PictureGate';
import type { PlaneSource, Texture } from 'apparatus/client/render/Texture';
import type { EngineHost } from './EngineHost';
import type { ZsInput } from './ZsInput';
import type { SpritePictures } from '../render/SpritePictures';
import type { ZsFrame } from '../render/ZsFrame';

const BLACK = rgb(0x000000);
const UNSCALED = 1;
const GREY : GreyLook = { weights: [0.299, 0.587, 0.114], shade: 1, backing: 0, tint: [0, 0, 0] };

export enum ZsStep {
    LIGHT = 1,
    COMPOSITE = 2,
}

export enum ZsLook {
    LIT = 1,
    IN_SIGHT = 2,
}

export const LIGHTING_TASTE : HdrLightingOptions = {
    memoryQuadSize: 672,
    rememberedBrightness: 0.12,
    outOfViewLighting: 0.25,
    exposure: 1.5,
    contrast: 1.6,
    brightestLighting: 1.6,
    nearShadowSoftness: 0.1,
    farShadowSoftness: 10,
    softestShadowDistance: 500,
    normalMapStrength: 0.7,
    lightHeight: 60,
    mostLights: 96,
};

export type ZsShell = GameShell<ZsFrame, EngineHost, ZsInput>;

export interface ZsShellParts {
    readonly shell : ZsShell;
    readonly lighting : HdrLighting;
    readonly painter : () => WorkerPainter;
    readonly stopPainter : () => void;
    readonly whenPicturesReady : (pictures : readonly Texture[]) => Promise<void>;
    readonly executor : () => GpuExecutor;
}

function fixedView(canvas : HTMLCanvasElement) : ShellView {
    const size = { width: canvas.width, height: canvas.height };
    return {
        screen: () => size,
        graphics: () => ({ pixelRatio: UNSCALED, spriteResolution: UNSCALED, chunkResolution: UNSCALED }),
        zoom: () => UNSCALED,
        uiScale: () => UNSCALED,
    };
}

function areAllReady(gate : PictureGate, pictures : readonly Texture[]) {
    let isReady = true;
    for (let i = 0; i < pictures.length; i++) {
        isReady = gate.isReady(pictures[i]) && isReady;
    }
    return isReady;
}

function blackBackground() {
    const look = new RendererLook();
    look.background = BLACK;
    return look;
}

export async function openZsShell(canvas : HTMLCanvasElement, sprites : SpritePictures,
    game : ShellGame<ZsFrame, ZsInput>, falloff : PlaneSource, images : readonly string[], onGpuGone : () => void) : Promise<ZsShellParts | null> {
    const lighting = new HdrLighting(LIGHTING_TASTE, falloff, { lightStep: ZsStep.LIGHT, compositeStep: ZsStep.COMPOSITE, litLook: ZsLook.LIT, inSightLook: ZsLook.IN_SIGHT });
    let painter : WorkerPainter | null = null;
    let worker : Worker | null = null;
    let executor : GpuExecutor | null = null;
    const paintWorker = () => {
        if (painter === null) {
            worker = new Worker(new URL('../../workers/paint.ts', import.meta.url), { type: 'module' });
            painter = new WorkerPainter(worker, spriteResolution(), null, undefined, images);
        }
        return painter;
    };
    const madeExecutor = () => {
        if (executor === null) throw new Error('The executor is made once the host is attached');
        return executor;
    };
    const heardFromPainter = () => new Promise<void>((heard) => {
        paintWorker();
        worker?.addEventListener('message', () => heard(), { once: true });
    });
    const whenPicturesReady = async (pictures : readonly Texture[]) => {
        const gate = madeExecutor().pictures;
        while (!areAllReady(gate, pictures)) {
            if (paintWorker().error !== null) throw new Error(`The pictures could not be painted: ${paintWorker().error}`);
            await heardFromPainter();
        }
    };
    const shell = await GameShell.open<ZsFrame, EngineHost, ZsInput, unknown>(canvas, {
        sprites,
        painter: paintWorker,
        grey: GREY,
        view: fixedView(canvas),
        game,
        look: blackBackground(),
        onGpuGone,
        executor: (gpu) => {
            executor = new GpuExecutor(gpu, GREY);
            lighting.install(executor);
            return executor;
        },
    });
    if (shell === null) return null;
    return {
        shell,
        lighting,
        painter: paintWorker,
        stopPainter: () => painter?.stop(),
        whenPicturesReady,
        executor: madeExecutor,
    };
}
