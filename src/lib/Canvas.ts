import { Vector } from './geometry/Vector';

export class Canvas {
    element : HTMLCanvasElement;
    center : Vector;

    constructor(element : HTMLCanvasElement) {
        this.element = element;
        this.center = new Vector(element.width / 2, element.height / 2);
    }

    get width() {
        return this.element.width;
    }

    get height() {
        return this.element.height;
    }
}
