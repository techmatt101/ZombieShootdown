import type { ShellHost } from 'apparatus/client/shell/GameShell';
import type { EffectListener } from 'apparatus/contract/effects/EffectEvent';
import { ChunkEventLog } from 'apparatus/contract/world/chunkEvents';
import type { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import type { ZsSim } from '../sim/ZsSim';
import { ZsSimFrame } from '../sim/ZsSimFrame';

const NOTHING_AHEAD : number[] = [];

export class ZsSimHost implements ShellHost<ZsInputFrame, ZsSimFrame> {
    readonly sim : ZsSim;
    readonly #frame = new ZsSimFrame();
    readonly #chunkEvents = new ChunkEventLog();
    readonly #stepped : () => void;
    #ahead : number[];

    constructor(sim : ZsSim, ahead : readonly number[], stepped : () => void) {
        this.sim = sim;
        this.#ahead = [...ahead];
        this.#stepped = stepped;
    }

    get lastFrame() : ZsSimFrame {
        return this.#frame;
    }

    step(input : ZsInputFrame, dt : number) {
        this.sim.step(input, dt);
        this.#stepped();
    }

    frame(dt : number) : ZsSimFrame {
        const frame = this.#frame;
        this.sim.buildFrame(frame);
        frame.show(dt);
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
        const log = this.#chunkEvents;
        log.clear();
        this.sim.takeChunkEvents(log);
        return log;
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
