import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { apparatus } from 'apparatus/tools/vite/apparatusPlugin';
import { ENGINE_WASM, SIM_WASM, WORLDGEN_WASM } from './wasmBuilds.ts';

const engineWasm = () => apparatus({ ...ENGINE_WASM, virtualId: 'virtual:zs-engine-wasm', assetName: 'engine.wasm', label: 'engine', optimizeVariable: 'ZS_WASM_OPTIMIZE' });
const simWasm = () => apparatus({ ...SIM_WASM, virtualId: 'virtual:zs-sim-wasm', assetName: 'sim.wasm', label: 'sim', optimizeVariable: 'ZS_WASM_OPTIMIZE' });
const worldgenWasm = () => apparatus({ ...WORLDGEN_WASM, virtualId: 'virtual:zs-worldgen-wasm', assetName: 'generateChunk.wasm', label: 'worldgen', optimizeVariable: 'ZS_WASM_OPTIMIZE' });

const inSrc = (path : string) => fileURLToPath(new URL(`src/${path}`, import.meta.url));

export default defineConfig({
    base: './',
    plugins: [engineWasm(), simWasm(), worldgenWasm()],
    build: {
        target: 'es2023',
        assetsDir: 'static',
    },
    worker: {
        format: 'es',
        plugins: () => [worldgenWasm()],
    },
    test: {
        include: ['src/**/*.test.ts'],
        setupFiles: ['apparatus/dialect/prelude'],
        alias: {
            'virtual:zs-engine-wasm': inSrc('testing/engineWasm.ts'),
            'virtual:zs-worldgen-wasm': inSrc('testing/worldgenWasm.ts'),
            'virtual:zs-sim-wasm': inSrc('testing/simWasm.ts'),
        },
    },
});
