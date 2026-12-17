import { BodyDrawing } from 'apparatus/bench/client/BodyDrawing';
import { BodyRamp } from 'apparatus/bench/client/BodyRamp';
import { BodyFrame } from 'apparatus/bench/contract/BodyFrame';
import { BodyBench } from 'apparatus/bench/sim/BodyBench';
import { InputHandler as ShellInputHandler } from 'apparatus/client/input/InputHandler';
import type { DrawList } from 'apparatus/client/render/draw/DrawList';
import type { WorldDrawing } from 'apparatus/client/render/Renderer';
import { MS_PER_STEP } from 'apparatus/client/shell/GameLoop';
import type { ShellHost } from 'apparatus/client/shell/GameShell';
import type { EffectListener } from 'apparatus/contract/effects/EffectEvent';
import { FrameCore } from 'apparatus/contract/frame/FrameCore';
import { ChunkEventLog } from 'apparatus/contract/world/chunkEvents';
import type { HdrLighting } from 'apparatus/lighting/client/HdrLighting';
import { RecordLightFrame } from 'apparatus/lighting/client/RecordLightFrame';
import { LightFrameRecord } from 'apparatus/lighting/contract/LightFrameRecord';
import { ZsTexture } from '../../contract/sprites/zsSprites';
import { loadImage } from '../../lib/assets';
import { Canvas } from '../../lib/Canvas';
import { byId } from '../../lib/dom';
import { wholeImage } from '../art/gameSprites';
import { SpritePictures } from '../render/SpritePictures';
import { ZsInput } from '../shell/ZsInput';
import { openZsShell, type ZsShellPartsOf } from '../shell/zsShell';
import { BUNNY_HEIGHT, BUNNY_PICTURE, BUNNY_WIDTH } from './bunnyPicture';

const WORLD_LAYER = 0;
const UNLIT = false;
const MS_PER_SECOND = 1000;
const NO_PLANE = null;
const NOTHING_AHEAD : number[] = [];

class BenchFrame extends FrameCore {
    readonly bodies = new BodyFrame();
}

class BenchFacts {
    readonly #bench : BodyBench;
    readonly #frame : BenchFrame;
    readonly exports = {
        cameraX: () => this.#frame.camera.x,
        cameraY: () => this.#frame.camera.y,
        cameraZoom: () => this.#frame.camera.zoom,
        entityCount: () => this.#bench.bodies.length,
    };

    constructor(bench : BodyBench, frame : BenchFrame) {
        this.#bench = bench;
        this.#frame = frame;
    }
}

class BenchHost implements ShellHost<ZsInput, BenchFrame> {
    readonly #bench : BodyBench;
    readonly #ramp : BodyRamp;
    readonly #frame : BenchFrame;
    readonly #noChunks = new ChunkEventLog();
    #ahead : number[];

    constructor(bench : BodyBench, ramp : BodyRamp, frame : BenchFrame, ahead : readonly number[]) {
        this.#bench = bench;
        this.#ramp = ramp;
        this.#frame = frame;
        this.#ahead = [...ahead];
    }

    step(_input : ZsInput, dt : number) {
        this.#ramp.frame(dt * MS_PER_STEP / MS_PER_SECOND);
        this.#bench.update(dt);
    }

    frame(dt : number) : BenchFrame {
        const frame = this.#frame;
        frame.dt = dt;
        this.#bench.writeFrame(frame.bodies);
        return frame;
    }

    between() {
    }

    spritesAhead() : number[] {
        const ahead = this.#ahead;
        this.#ahead = NOTHING_AHEAD;
        return ahead;
    }

    chunkEvents() : ChunkEventLog {
        return this.#noChunks;
    }

    playBackEffects(_listener : EffectListener) {
    }

    resize() {
    }

    isPaused() {
        return false;
    }

    dispose() {
    }
}

class UnlitBodies implements WorldDrawing<BenchFrame> {
    readonly #lighting : HdrLighting;
    readonly #bodies : BodyDrawing;
    readonly #lightFrame = new RecordLightFrame(new LightFrameRecord(), {
        memoryMask() : never {
            throw new Error('The bench remembers no chunks');
        },
    });

    constructor(lighting : HdrLighting, bodies : BodyDrawing) {
        this.#lighting = lighting;
        this.#bodies = bodies;
    }

    draw(list : DrawList, textures : unknown, frame : BenchFrame) {
        this.#lighting.light(list, this.#lightFrame, UNLIT);
        this.#bodies.draw(list, textures, frame);
    }
}

export class BunnyBench {
    readonly canvas : Canvas;
    readonly pictures = new SpritePictures();
    readonly #frame = new BenchFrame();
    readonly #bench : BodyBench;
    readonly #ramp : BodyRamp;
    readonly engine : BenchFacts;
    #parts : ZsShellPartsOf<BenchFrame, BenchHost, ZsInput, unknown> | null = null;

    constructor() {
        this.canvas = new Canvas(byId<HTMLCanvasElement>('game'));
        const bench = this.#bench = new BodyBench(BUNNY_WIDTH, BUNNY_HEIGHT);
        this.#ramp = new BodyRamp((count) => bench.addBodies(count));
        this.engine = new BenchFacts(bench, this.#frame);
    }

    get loop() {
        const parts = this.#parts;
        if (parts === null) throw new Error('The bunny bench is not loaded yet');
        return parts.shell.loop;
    }

    get isDrawnWhole() {
        const parts = this.#parts;
        return parts !== null && parts.executor().counts.skipped === 0 && parts.painter().waiting === 0;
    }

    dispose() {
        this.#ramp.stop();
        const parts = this.#parts;
        if (parts !== null) {
            parts.shell.dispose();
            parts.stopPainter();
        }
    }

    async load() {
        const image = new Image();
        image.src = BUNNY_PICTURE;
        await image.decode();
        const parts = await openZsShell<BenchFrame, BenchHost, ZsInput, unknown>(this.canvas.element, this.pictures, {}, await loadImage('vision'), [image.src], () => this.dispose());
        if (parts === null) throw new Error('WebGPU is not supported');
        this.#parts = parts;
        this.pictures.describe(ZsTexture.BUNNY, wholeImage(image.src, image, NO_PLANE));
        this.#placeCamera();
        const shell = parts.shell;
        shell.attach(new BenchHost(this.#bench, this.#ramp, this.#frame, this.pictures.describedIds()), new ShellInputHandler(new ZsInput(), shell.signal));
        const pictures = this.pictures;
        const bodies = new BodyDrawing(this.#frame.bodies, () => pictures.pictureOf(ZsTexture.BUNNY), BUNNY_WIDTH, BUNNY_HEIGHT, parts.lighting.ids.litLook);
        shell.renderer.addWorldDrawing(WORLD_LAYER, new UnlitBodies(parts.lighting, bodies));
        await shell.picturesIn;
        this.#ramp.start();
        shell.loop.start();
    }

    #placeCamera() {
        const camera = this.#frame.camera, centre = this.canvas.center;
        camera.x = centre.x;
        camera.y = centre.y;
        camera.screenCentreX = centre.x;
        camera.screenCentreY = centre.y;
        camera.right = centre.x * 2;
        camera.bottom = centre.y * 2;
    }
}
