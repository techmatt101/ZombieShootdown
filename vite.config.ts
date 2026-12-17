import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { apparatus } from 'apparatus/tools/vite/apparatusPlugin';
import { SIM_WASM } from './wasmBuilds.ts';

const simWasm = () => apparatus({ ...SIM_WASM, virtualId: 'virtual:zs-sim-wasm', assetName: 'sim.wasm', label: 'sim', optimizeVariable: 'ZS_WASM_OPTIMIZE' });

const inSrc = (path : string) => fileURLToPath(new URL(`src/${path}`, import.meta.url));

export default defineConfig({
    base: './',
    plugins: [simWasm()],
    build: {
        target: 'es2023',
        assetsDir: 'static',
    },
    worker: {
        format: 'es',
    },
    test: {
        include: ['src/**/*.test.ts'],
        setupFiles: ['apparatus/dialect/prelude'],
        alias: {
            'virtual:zs-sim-wasm': inSrc('testing/simWasm.ts'),
        },
    },
});
