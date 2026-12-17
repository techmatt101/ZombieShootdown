import { InputHandler as ShellInputHandler } from 'apparatus/client/input/InputHandler';
import { BunnyTest } from './BunnyTest';
import { GameMode, type Engine } from '../engine/Engine';
import { Canvas } from '../lib/Canvas';
import { byId } from '../lib/dom';
import { loadImage } from '../lib/assets';
import { describeBunny } from './art/gameSprites';
import { EngineLightFrame } from './render/EngineLightFrame';
import { FramePainter } from './render/FramePainter';
import { MaskPictures } from './render/MaskPictures';
import { SpritePictures } from './render/SpritePictures';
import { EngineHost } from './shell/EngineHost';
import { ZsInput } from './shell/ZsInput';
import { openZsShell, type ZsShellParts } from './shell/zsShell';
import type { ZsFrame } from './render/ZsFrame';

const UNLIT = false;
const WORLD_LAYER = 0;

export class BunnyTesterGame {
    canvas : Canvas;
    engine : Engine;
    pictures = new SpritePictures();
    bunnyTest : BunnyTest;
    #parts : ZsShellParts | null = null;
    #framePainter : FramePainter | null = null;

    constructor(engine : Engine) {
        this.engine = engine;
        this.canvas = new Canvas(byId<HTMLCanvasElement>('game'));
        this.bunnyTest = new BunnyTest((count) => engine.exports.addBunnies(count));
    }

    get loop() {
        const parts = this.#parts;
        if (parts === null) throw new Error('The bunny tester is not loaded yet');
        return parts.shell.loop;
    }

    get isDrawnWhole() {
        const parts = this.#parts;
        return parts !== null && this.#framePainter !== null && parts.executor().counts.skipped === 0 && parts.painter().waiting === 0;
    }

    dispose() {
        this.bunnyTest.stop();
        const parts = this.#parts;
        if (parts !== null) {
            parts.shell.dispose();
            parts.stopPainter();
        }
    }

    async load() {
        const image = this.bunnyTest.image;
        await image.decode();
        const parts = await openZsShell<ZsFrame, EngineHost, ZsInput, unknown>(this.canvas.element, this.pictures, {}, await loadImage('vision'), [image.src], () => this.dispose());
        if (parts === null) throw new Error('WebGPU is not supported');
        this.#parts = parts;
        describeBunny(this.pictures, this.engine, image.src, image);
        this.engine.start(0, GameMode.BUNNIES, this.canvas.center.x, this.canvas.center.y);
        const shell = parts.shell;
        const around = { beforeStep: (dt : number) => this.bunnyTest.update(dt), stepped: () => {} };
        shell.attach(new EngineHost(this.engine, this.pictures.describedIds(), around), new ShellInputHandler(new ZsInput(), shell.signal));
        const painter = this.#framePainter = new FramePainter(parts.lighting, this.pictures, new EngineLightFrame(new MaskPictures(this.engine.exports.memorySize(), parts.executor())));
        painter.isLit = UNLIT;
        shell.renderer.addWorldDrawing(WORLD_LAYER, painter);
        await shell.picturesIn;
        this.bunnyTest.start();
        shell.loop.start();
    }
}
