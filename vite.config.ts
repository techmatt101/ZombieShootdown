import { defineConfig } from 'vitest/config';

export default defineConfig({
    base: './',
    build: {
        target: 'es2023',
        assetsDir: 'static',
    },
    worker: {
        format: 'es',
    },
    test: {
        include: ['src/**/*.test.ts'],
    },
});
