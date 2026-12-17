import type { ShellHost } from 'apparatus/client/shell/GameShell';
import type { EffectListener } from 'apparatus/contract/effects/EffectEvent';
import { ChunkEventLog } from 'apparatus/contract/world/chunkEvents';
import type { Engine } from '../../engine/Engine';
import { ZsFrame } from '../render/ZsFrame';
import type { ZsInput } from './ZsInput';

const NOTHING_AHEAD : number[] = [];

export interface StepAround {
    beforeStep(dt : number) : void;
    stepped() : void;
}

export class EngineHost implements ShellHost<ZsInput, ZsFrame> {
    readonly #engine : Engine;
    readonly #frame = new ZsFrame();
    readonly #noChunkEvents = new ChunkEventLog();
    readonly #around : StepAround;
    #ahead : number[];

    constructor(engine : Engine, ahead : readonly number[], around : StepAround) {
        this.#engine = engine;
        this.#ahead = [...ahead];
        this.#around = around;
    }

    step(_input : ZsInput, dt : number) {
        this.#around.beforeStep(dt);
        this.#engine.step(dt);
        this.#around.stepped();
    }

    frame(dt : number) : ZsFrame {
        const frame = this.#frame;
        frame.show(this.#engine.readFrame(), dt);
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
        return this.#noChunkEvents;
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
