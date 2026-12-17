import { WorkerPainter } from 'apparatus/client/paint/WorkerPainter';
import { rgb } from 'apparatus/client/render/draw/colour';
import { GpuExecutor } from 'apparatus/client/render/gpu/GpuExecutor';
import type { GreyLook } from 'apparatus/client/render/gpu/GreyLook';
import { RendererLook } from 'apparatus/client/render/RendererLook';
import { spriteResolution } from 'apparatus/client/render/resolution';
import { GameShell, type ShellFloors, type ShellGame, type ShellHost, type ShellInput, type ShellView } from 'apparatus/client/shell/GameShell';
import type { FrameCore } from 'apparatus/contract/frame/FrameCore';
import { HdrLighting, type HdrLightingOptions } from 'apparatus/lighting/client/HdrLighting';
import type { PlaneSource } from 'apparatus/client/render/Texture';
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

export interface ZsShellPartsOf<F extends FrameCore, H extends ShellHost<I, F>, I extends ShellInput, L> {
    readonly shell : GameShell<F, H, I, L>;
    readonly lighting : HdrLighting;
    readonly painter : () => WorkerPainter;
    readonly stopPainter : () => void;
    readonly executor : () => GpuExecutor;
}

export type ZsShellParts = ZsShellPartsOf<ZsFrame, EngineHost, ZsInput, unknown>;

function fixedView(canvas : HTMLCanvasElement) : ShellView {
    const size = { width: canvas.width, height: canvas.height };
    return {
        screen: () => size,
        graphics: () => ({ pixelRatio: UNSCALED, spriteResolution: UNSCALED, chunkResolution: UNSCALED }),
        zoom: () => UNSCALED,
        uiScale: () => UNSCALED,
    };
}

function blackBackground() {
    const look = new RendererLook();
    look.background = BLACK;
    return look;
}

export async function openZsShell<F extends FrameCore, H extends ShellHost<I, F>, I extends ShellInput, L>(
    canvas : HTMLCanvasElement, sprites : SpritePictures, game : ShellGame<F, I>, falloff : PlaneSource, images : readonly string[], onGpuGone : () => void,
    floors? : (painter : () => WorkerPainter) => ShellFloors<H, L>) : Promise<ZsShellPartsOf<F, H, I, L> | null> {
    const lighting = new HdrLighting(LIGHTING_TASTE, falloff, { lightStep: ZsStep.LIGHT, compositeStep: ZsStep.COMPOSITE, litLook: ZsLook.LIT, inSightLook: ZsLook.IN_SIGHT });
    let painter : WorkerPainter | null = null;
    let executor : GpuExecutor | null = null;
    const paintWorker = () => {
        painter ??= new WorkerPainter(new Worker(new URL('../../workers/paint.ts', import.meta.url), { type: 'module' }), spriteResolution(), null, undefined, images);
        return painter;
    };
    const madeExecutor = () => {
        if (executor === null) throw new Error('The executor is made once the host is attached');
        return executor;
    };
    const shell = await GameShell.open<F, H, I, L>(canvas, {
        sprites,
        painter: paintWorker,
        grey: GREY,
        view: fixedView(canvas),
        game,
        look: blackBackground(),
        onGpuGone,
        waitsForPictures: true,
        floors: floors?.(paintWorker),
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
        executor: madeExecutor,
    };
}
