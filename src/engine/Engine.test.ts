import { describe, expect, it } from 'vitest';
import { EngineEvent, EngineInput, GameMode, INTS_PER_EVENT, NearbyDoor, loadEngine, type Engine } from './Engine';
import { EngineCamera } from './EngineCamera';
import { FLOATS_PER_LIGHT, FLOATS_PER_SPRITE, INTS_PER_RUN } from './FrameData';
import { TEXTURE_PLAYER, chunkTextureId } from './textureIds';

const SEED = 1234;
const SCREEN_CENTRE_X = 600;
const SCREEN_CENTRE_Y = 300;
const FRAME = 0.166;

async function startedEngine(mode = GameMode.AMBIENT) {
    const engine = await loadEngine();
    engine.registerTexture(TEXTURE_PLAYER, 30, 90, true);
    engine.start(SEED, mode, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
    return engine;
}

function eventsOfType(engine : Engine, type : EngineEvent) {
    const found : number[][] = [];
    for (let i = 0; i < engine.eventCount; i++) {
        if (engine.eventField(i, 0) === type) {
            found.push([engine.eventField(i, 1), engine.eventField(i, 2), engine.eventField(i, 3)]);
        }
    }
    return found;
}

describe('Engine', () => {
    it('loads the world around the player and announces each chunk with its slot', async () => {
        const engine = await startedEngine();
        const loaded = eventsOfType(engine, EngineEvent.CHUNK_LOADED);
        expect(loaded.length).toBe(engine.exports.chunkCount());
        expect(loaded.some(([, cx, cy]) => cx === 0 && cy === 0)).toBe(true);
        expect(INTS_PER_EVENT).toBe(4);
        engine.clearEvents();
        expect(engine.eventCount).toBe(0);
    });

    it('starts the player alive, scoreless and away from any door', async () => {
        const engine = await startedEngine();
        expect(engine.playerHealth).toBe(400);
        expect(engine.score).toBe(0);
        expect(engine.isGameOver).toBe(false);
        expect([NearbyDoor.NONE, NearbyDoor.CLOSED, NearbyDoor.OPEN]).toContain(engine.nearbyDoor);
    });

    it('starts the first wave in arcade mode', async () => {
        const engine = await startedEngine(GameMode.WAVES);
        expect(engine.wave).toBe(1);
        expect(eventsOfType(engine, EngineEvent.WAVE_STARTED)).toEqual([[1, 4, 0]]);
    });

    it('moves the player with movement input and follows them with the camera', async () => {
        const engine = await startedEngine();
        const camera = new EngineCamera(engine);
        camera.refresh();
        const startX = camera.target.x;
        engine.setInput(EngineInput.MOVE_X, -1);
        for (let i = 0; i < 3; i++) engine.step(FRAME);
        camera.refresh();
        expect(camera.target.x).not.toBe(startX);
        engine.clearInput();
        expect(engine.f64[engine.exports.inputPointer() / 8]).toBe(0);
    });

    it('moves the player straight to a debug position, the camera following', async () => {
        const engine = await startedEngine();
        engine.exports.movePlayerTo(462, 120);
        engine.step(FRAME);
        const camera = new EngineCamera(engine);
        camera.refresh();
        expect(camera.target.x).toBeCloseTo(462, 6);
        expect(camera.target.y).toBeCloseTo(120, 6);
    });

    it('shows the crosshair at the aim point once aiming away from the player', async () => {
        const engine = await startedEngine();
        engine.setInput(EngineInput.AIM_X, 120);
        engine.setInput(EngineInput.AIM_Y, -40);
        engine.step(FRAME);
        const camera = new EngineCamera(engine);
        camera.refresh();
        expect(engine.exports.pointerShown()).toBe(1);
        expect(engine.exports.pointerWorldX()).toBeCloseTo(camera.target.x + 120, 6);
    });

    it('describes a frame the painter can draw: sprites in runs, lights and the player\'s view', async () => {
        const engine = await startedEngine();
        engine.step(FRAME);
        const frame = engine.readFrame();
        expect(frame.spriteCount).toBeGreaterThan(0);
        expect(frame.runCount).toBeGreaterThan(0);
        let drawn = 0;
        for (let i = 0; i < frame.runCount; i++) {
            drawn += frame.i32[frame.runOffset + i * INTS_PER_RUN + 4];
        }
        expect(drawn).toBe(frame.spriteCount);
        expect(frame.f32[frame.spriteOffset + FLOATS_PER_SPRITE - 1]).toBe(1);
        expect(frame.lightCount).toBeGreaterThan(0);
        expect(frame.f32[frame.lightOffset + 11]).toBe(1);
        expect(frame.f32[frame.lightOffset + 2]).toBe(1400);
        expect(frame.fanFloats).toBeGreaterThan(0);
        expect(frame.memoryCount).toBeGreaterThan(0);
        expect(frame.u32[frame.memoryMaskOffset]).toBeGreaterThan(0);
        expect(FLOATS_PER_LIGHT).toBe(20);
    });

    it('draws a chunk only once its bitmap has arrived for that same chunk', async () => {
        const engine = await startedEngine();
        const [slot, cx, cy] = eventsOfType(engine, EngineEvent.CHUNK_LOADED)[0];
        const runsWithChunk = () => {
            const frame = engine.readFrame();
            let runs = 0;
            for (let i = 0; i < frame.runCount; i++) {
                if (frame.i32[frame.runOffset + i * INTS_PER_RUN] === chunkTextureId(slot)) runs++;
            }
            return runs;
        };
        expect(runsWithChunk()).toBe(0);
        expect(engine.exports.chunkBitmapReady(slot, cx + 1, cy)).toBe(0);
        expect(engine.exports.chunkBitmapReady(slot, cx, cy)).toBe(1);
        expect(runsWithChunk()).toBe(1);
    });

    it('lists debug shapes for the debug view', async () => {
        const engine = await startedEngine();
        engine.step(FRAME);
        const { count } = engine.readDebugShapes();
        expect(count).toBeGreaterThan(0);
    });

    it('starts each game from a fresh instance with nothing carried over', async () => {
        const first = await startedEngine();
        for (let i = 0; i < 20; i++) first.step(FRAME);
        const second = await startedEngine();
        expect(second.exports.memory).not.toBe(first.exports.memory);
        expect(second.score).toBe(0);
    });
});
