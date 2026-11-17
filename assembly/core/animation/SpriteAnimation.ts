import { Texture } from '../../lib/Texture';

const NOT_SHOWN: i32 = -1;

export class AnimationFrame {
    constructor(public x: f64, public y: f64, public width: f64, public height: f64, public shownUntil: f64) {}
}

export class SpriteAnimationData {
    constructor(public animationTime: f64, public frames: AnimationFrame[], public playsOnce: bool = false) {}
}

export class SpriteAnimation {
    private step: i32 = 0;
    private time: f64 = 0;
    private data: SpriteAnimationData;

    constructor(data: SpriteAnimationData) {
        this.data = data;
        if (data.playsOnce) {
            this.time = data.animationTime;
            this.step = data.frames.length - 1;
        }
    }

    play(): void {
        this.time = 0;
        this.step = NOT_SHOWN;
    }

    update(dt: f64, texture: Texture): void {
        const data = this.data;
        this.time += dt;
        let step = max(this.step, 0);
        if (this.time > data.animationTime) {
            if (data.playsOnce) {
                this.time = data.animationTime;
            } else {
                this.time %= data.animationTime;
                step = 0;
            }
        }
        const frames = data.frames;
        const lastStep = frames.length - 1;
        while (step < lastStep && this.time > unchecked(frames[step]).shownUntil) {
            step++;
        }
        if (step !== this.step) {
            this.step = step;
            showFrame(unchecked(frames[step]), texture);
        }
    }
}

export function showFrame(frame: AnimationFrame, texture: Texture): void {
    texture.sourcePos.set(frame.x, frame.y);
    texture.sourceWidth = frame.width;
    texture.sourceHeight = frame.height;
}
