import { describe, expect, it } from 'vitest';
import instantiateEquivalence from '../testing/wasm/equivalence.wasm?init';
import { computeVisibilityPolygon } from './visibility';
import { fillPolygon } from './fillPolygon';
import { TileMap } from '../world/TileMap';
import { createRandom } from '../world/random';
import { generatedChunks } from '../testing/worldFixtures';
import { TILE_SIZE } from '../world/constants';

interface EquivalenceExports {
    memory : WebAssembly.Memory;
    loadWorld(seed : number, radius : number) : void;
    visibility(x : number, y : number, radius : number, hasArc : number, direction : number, halfAngle : number) : number;
    polygonPointer() : number;
    fillVisible(floats : number, left : number, top : number, pixelSize : number) : number;
}

const SEEDS = [5, 1234, 987654321];
const LIGHTS_PER_SEED = 400;
const MASK_SIZE = 96;
const WORLD_RADIUS = 2;
const SPAN = (WORLD_RADIUS * 2 + 1) * 16 * TILE_SIZE;
const POINT_TOLERANCE = 0.01;

async function loadEquivalence() {
    const instance = await instantiateEquivalence({ env: { abort() { throw new Error('wasm aborted'); }, seed: () => 1 } });
    return instance.exports as unknown as EquivalenceExports;
}

describe('wasm lighting matches the TypeScript lighting', () => {
    it('casts the same visibility polygons and fills the same memory pixels', async () => {
        const wasm = await loadEquivalence();
        let compared = 0, maskPixels = 0;
        for (let s = 0; s < SEEDS.length; s++) {
            const tileMap = new TileMap(generatedChunks(SEEDS[s], WORLD_RADIUS));
            wasm.loadWorld(SEEDS[s], WORLD_RADIUS);
            const random = createRandom(SEEDS[s]);
            for (let i = 0; i < LIGHTS_PER_SEED; i++) {
                const x = (random() - 0.5) * SPAN, y = (random() - 0.5) * SPAN;
                if (tileMap.isSolidTile(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))) continue;
                const radius = 200 + random() * 1200;
                const hasArc = random() < 0.5;
                const direction = (random() - 0.5) * Math.PI * 2, halfAngle = 0.2 + random();
                const expected = computeVisibilityPolygon(tileMap, x, y, radius, hasArc ? { direction, halfAngle } : null);
                const floats = wasm.visibility(x, y, radius, hasArc ? 1 : 0, direction, halfAngle);
                const actual = new Float32Array(wasm.memory.buffer, wasm.polygonPointer(), floats);
                expect(floats, `light ${i} of seed ${SEEDS[s]}`).toBe(expected.length);
                for (let p = 0; p < floats; p++) {
                    expect(Math.abs(actual[p] - expected[p]), `point ${p} of light ${i}`).toBeLessThanOrEqual(POINT_TOLERANCE);
                }

                const left = Math.floor(x / 672) * 672, top = Math.floor(y / 672) * 672;
                const expectedMask = new Uint8Array(MASK_SIZE * MASK_SIZE);
                fillPolygon(expectedMask, MASK_SIZE, expected, left, top, 7);
                const actualMask = new Uint8Array(wasm.memory.buffer, wasm.fillVisible(floats, left, top, 7), MASK_SIZE * MASK_SIZE);
                for (let m = 0; m < expectedMask.length; m++) {
                    if (expectedMask[m] !== actualMask[m]) maskPixels++;
                }
                compared++;
            }
        }
        expect(compared).toBeGreaterThan(200);
        expect(maskPixels).toBe(0);
    });
});
