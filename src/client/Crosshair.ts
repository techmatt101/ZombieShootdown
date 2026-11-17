import type { ViewCamera } from '../engine/EngineCamera';
import { loadImage } from '../lib/assets';
import type { IVector } from '../lib/geometry/IVector';

const CROSSHAIR_SIZE = 32;
const HALF_CROSSHAIR = CROSSHAIR_SIZE / 2;

export class Crosshair {
    #camera : ViewCamera;
    #image : CanvasImageSource | null = null;
    #onScreen = { x: 0, y: 0 };

    constructor(camera : ViewCamera) {
        this.#camera = camera;
        void loadImage('crosshair').then((image) => {
            this.#image = image;
        });
    }

    paint(ctx : CanvasRenderingContext2D, worldPoint : IVector) {
        const image = this.#image;
        if (image === null) return;
        const onScreen = this.#camera.worldToScreen(worldPoint, this.#onScreen);
        ctx.drawImage(image, Math.round(onScreen.x - HALF_CROSSHAIR), Math.round(onScreen.y - HALF_CROSSHAIR), CROSSHAIR_SIZE, CROSSHAIR_SIZE);
    }
}
