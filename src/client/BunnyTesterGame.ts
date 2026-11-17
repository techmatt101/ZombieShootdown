import { BunnyTest } from './BunnyTest';
import { GameMode, type Engine } from '../engine/Engine';
import { TextureRegistry } from '../engine/TextureRegistry';
import { TEXTURE_BUNNY } from '../engine/textureIds';
import { createGpuContext } from '../core/render/gpu/GpuContext';
import { GpuRenderer } from '../core/render/GpuRenderer';
import { Canvas } from '../lib/Canvas';
import { GameLoop } from '../lib/GameLoop';
import { byId } from '../lib/dom';

const UNLIT = false;

export class BunnyTesterGame {
    loop : GameLoop;
    canvas : Canvas;
    renderer = new GpuRenderer();
    engine : Engine;
    textures = new TextureRegistry();
    bunnyTest : BunnyTest;

    constructor(engine : Engine) {
        this.engine = engine;
        this.loop = new GameLoop((dt : number) => this.update(dt));
        this.canvas = new Canvas(byId<HTMLCanvasElement>('game'));
        this.bunnyTest = new BunnyTest((count) => engine.exports.addBunnies(count));
    }

    update(dt : number) {
        this.bunnyTest.update(dt);
        this.engine.step(dt);
        this.renderer.paint(this.engine.readFrame(), this.textures, UNLIT);
    }

    dispose() {
        this.loop.pause();
        this.bunnyTest.stop();
        this.renderer.dispose();
    }

    async load() {
        const image = this.bunnyTest.image;
        await image.decode();
        this.textures.set(TEXTURE_BUNNY, image, null);
        this.engine.registerTexture(TEXTURE_BUNNY, image.width, image.height, false);
        this.engine.start(0, GameMode.BUNNIES, this.canvas.center.x, this.canvas.center.y);
        await this.renderer.init(await createGpuContext(this.canvas.element), this.engine.exports.memorySize());
        this.bunnyTest.start();
        this.loop.start();
    }
}
