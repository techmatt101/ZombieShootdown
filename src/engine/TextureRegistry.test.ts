import { describe, expect, it } from 'vitest';
import { TextureRegistry } from './TextureRegistry';
import type { TextureSource } from '../lib/Texture';

const image = { width: 10, height: 10 } as TextureSource;
const normals = { width: 10, height: 10 } as TextureSource;

describe('TextureRegistry', () => {
    it('finds a texture and its normal map by id, and nothing for no texture', () => {
        const registry = new TextureRegistry();
        registry.set(3, image, normals);
        expect(registry.sourceOf(3)).toBe(image);
        expect(registry.normalsOf(3)).toBe(normals);
        expect(registry.sourceOf(-1)).toBeNull();
        expect(registry.sourceOf(4)).toBeNull();
    });

    it('hands back what it held when a texture is taken away', () => {
        const registry = new TextureRegistry();
        registry.set(70, image, normals);
        expect(registry.take(70)).toEqual({ source: image, normals });
        expect(registry.sourceOf(70)).toBeNull();
        expect(registry.take(70)).toEqual({ source: null, normals: null });
    });
});
