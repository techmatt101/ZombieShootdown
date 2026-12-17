import type { DataPicture } from 'apparatus/client/render/draw/DataPicture';
import type { LightFrame } from 'apparatus/lighting/client/LightFrame';
import { emptyFrame, type FrameData } from '../../engine/FrameData';
import type { MaskPictures } from './MaskPictures';

export class EngineLightFrame implements LightFrame {
    readonly #masks : MaskPictures;
    #frame : FrameData = emptyFrame();

    constructor(masks : MaskPictures) {
        this.#masks = masks;
    }

    read(frame : FrameData) {
        this.#frame = frame;
    }

    get f32() {
        return this.#frame.f32;
    }

    get u32() {
        return this.#frame.u32;
    }

    get lightOffset() {
        return this.#frame.lightOffset;
    }

    get lightCount() {
        return this.#frame.lightCount;
    }

    get hasGlow() {
        return this.#frame.hasGlow;
    }

    get fanOffset() {
        return this.#frame.fanOffset;
    }

    get fanFloats() {
        return this.#frame.fanFloats;
    }

    get fanVersion() {
        return this.#frame.fanVersion;
    }

    get fanFirstOffset() {
        return this.#frame.fanFirstOffset;
    }

    get fanCountOffset() {
        return this.#frame.fanCountOffset;
    }

    get shadowOffset() {
        return this.#frame.shadowOffset;
    }

    get shadowFloats() {
        return this.#frame.shadowFloats;
    }

    get shadowFirstOffset() {
        return this.#frame.shadowFirstOffset;
    }

    get shadowCountOffset() {
        return this.#frame.shadowCountOffset;
    }

    get memoryCount() {
        return this.#frame.memoryCount;
    }

    get memoryOriginOffset() {
        return this.#frame.memoryQuadOffset;
    }

    memoryMask(i : number) : DataPicture {
        const frame = this.#frame;
        return this.#masks.maskOf(frame.i32[frame.memoryIdOffset + i], frame.i32[frame.memoryVersionOffset + i], frame.u8, frame.u32[frame.memoryMaskOffset + i]);
    }

    get viewLeft() {
        return this.#frame.viewLeft;
    }

    get viewTop() {
        return this.#frame.viewTop;
    }

    get zoom() {
        return this.#frame.zoom;
    }

    get focusX() {
        return this.#frame.focusX;
    }

    get focusY() {
        return this.#frame.focusY;
    }
}
