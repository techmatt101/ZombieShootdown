import type { HitchMeter } from 'apparatus/client/debug/HitchMeter';

const LINE_HEIGHT = 14;
const PADDING = 8;
const WIDTH = 210;
const FRAMES_AVERAGED = 64;
const MS_PER_SECOND = 1000;
const MS_DIGITS = 2;

export class PerfOverlay {
    readonly #hitches : HitchMeter;
    readonly #lines : string[] = [];

    constructor(hitches : HitchMeter) {
        this.#hitches = hitches;
    }

    paint(ctx : CanvasRenderingContext2D, width : number) {
        const hitches = this.#hitches;
        const mean = hitches.recentMean(FRAMES_AVERAGED);
        const lines = this.#lines;
        lines.length = 0;
        lines.push(`fps ${mean.gap > 0 ? Math.round(MS_PER_SECOND / mean.gap) : 0}`);
        lines.push(`step ${mean.step.toFixed(MS_DIGITS)}ms`);
        lines.push(`paint ${mean.paint.toFixed(MS_DIGITS)}ms`);
        lines.push(`frame ${mean.gap.toFixed(MS_DIGITS)}ms`);
        for (let i = 0; i < hitches.counterCount; i++) {
            lines.push(`${hitches.counterName(i)} ${hitches.count(i)}`);
        }

        const left = width - WIDTH - PADDING;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(left, PADDING, WIDTH, lines.length * LINE_HEIGHT + PADDING);
        ctx.fillStyle = '#0f0';
        ctx.font = '11px monospace';
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], left + PADDING, PADDING + (i + 1) * LINE_HEIGHT);
        }
        ctx.restore();
    }
}
