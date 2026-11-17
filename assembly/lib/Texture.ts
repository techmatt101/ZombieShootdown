import { Vector } from './geometry/Vector';

export const NO_TEXTURE: i32 = -1;
const WHOLE_IMAGE: f64 = 0;

export class Texture {
    emissive: i32 = NO_TEXTURE;

    constructor(
        public id: i32,
        public pos: Vector,
        public width: f64,
        public height: f64,
        public sourcePos: Vector = new Vector(),
        public sourceWidth: f64 = WHOLE_IMAGE,
        public sourceHeight: f64 = WHOLE_IMAGE,
    ) {}

    get isWholeImage(): bool {
        return this.sourceWidth === WHOLE_IMAGE;
    }
}
