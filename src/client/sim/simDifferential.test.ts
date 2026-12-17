import { describe, expect, it } from 'vitest';
import { ChunkEventLog } from 'apparatus/contract/world/chunkEvents';
import { DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import { ZsMode } from '../../contract/game/ZsMode';
import { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import { LocalZsSim } from './LocalZsSim';
import { WasmZsSim, loadSimExports } from './WasmZsSim';
import { ZsSimFrame } from './ZsSimFrame';
import { debugDigest, eventsDigest, frameDigests, scriptedInput } from './simDigest';

const SEED = 1234;
const SCREEN_CENTRE_X = 600;
const SCREEN_CENTRE_Y = 325;
const DT = 0.166;
const DEFAULT_STEPS = 600;
const STEPS = Number(process.env.ZS_DIFFERENTIAL_STEPS ?? DEFAULT_STEPS);
const PURITY_CHECK_EVERY = 50;
const TIMEOUT_MS = 600_000;

async function freshWasmSim(mode : ZsMode) {
    return new WasmZsSim(await loadSimExports(), SEED, mode, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
}

describe('the sim built as wasm against the same sim run as TypeScript', () => {
    for (const mode of [ZsMode.WAVES, ZsMode.AMBIENT]) {
        it(`plays the same game step by step, every frame alike (${ZsMode[mode]})`, async () => {
            const local = new LocalZsSim(SEED, mode, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
            const wasm = await freshWasmSim(mode);
            const input = new ZsInputFrame();
            const localFrame = new ZsSimFrame(), wasmFrame = new ZsSimFrame();
            const localChunks = new ChunkEventLog(), wasmChunks = new ChunkEventLog();
            const localDebug = new DebugShapeList(), wasmDebug = new DebugShapeList();
            for (let step = 0; step < STEPS; step++) {
                scriptedInput(input, step);
                local.step(input, DT);
                wasm.step(input, DT);
                local.buildFrame(localFrame);
                wasm.buildFrame(wasmFrame);
                local.buildDebug(localDebug);
                wasm.buildDebug(wasmDebug);
                const expected = { step, ...frameDigests(localFrame), debug: debugDigest(localDebug), events: eventsDigest(local, localChunks) };
                const actual = { step, ...frameDigests(wasmFrame), debug: debugDigest(wasmDebug), events: eventsDigest(wasm, wasmChunks) };
                if (JSON.stringify(actual) !== JSON.stringify(expected)) expect(actual).toEqual(expected);
            }
        }, TIMEOUT_MS);
    }
});

describe('building a frame', () => {
    it('changes nothing in the game, nor does building the debug view: one built every step plays as one built only now and then', () => {
        const everyStep = new LocalZsSim(SEED, ZsMode.WAVES, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const nowAndThen = new LocalZsSim(SEED, ZsMode.WAVES, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const input = new ZsInputFrame();
        const everyFrame = new ZsSimFrame(), sometimesFrame = new ZsSimFrame();
        const everyChunks = new ChunkEventLog(), sometimesChunks = new ChunkEventLog();
        const debug = new DebugShapeList();
        for (let step = 0; step < STEPS; step++) {
            scriptedInput(input, step);
            everyStep.step(input, DT);
            nowAndThen.step(input, DT);
            everyStep.buildFrame(everyFrame);
            everyStep.buildDebug(debug);
            everyStep.buildFrame(everyFrame);
            const expectedEvents = eventsDigest(everyStep, everyChunks);
            const actualEvents = eventsDigest(nowAndThen, sometimesChunks);
            expect(actualEvents).toBe(expectedEvents);
            if (step % PURITY_CHECK_EVERY !== 0) continue;
            nowAndThen.buildFrame(sometimesFrame);
            expect({ step, ...frameDigests(sometimesFrame, false) }).toEqual({ step, ...frameDigests(everyFrame, false) });
        }
    });
});
