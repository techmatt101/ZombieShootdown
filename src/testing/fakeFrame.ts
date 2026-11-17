import { FLOATS_PER_LIGHT, FLOATS_PER_SPRITE, INTS_PER_RUN, SpriteKind, type FrameData } from '../core/render/gpu/FrameData';
import type { TextureLookup } from '../engine/TextureRegistry';
import type { TextureSource } from '../lib/Texture';

export const MEMORY_SIZE = 96;
const NO_CONE = -2;
const MEMORY_BYTES = 1 << 20;
const DEFAULT_FAN_VERTICES = 9;

export interface FakeSprite {
    texture? : number;
    kind? : SpriteKind;
    normals? : boolean;
}

export interface FakeLight {
    x? : number;
    y? : number;
    radius? : number;
    isSight? : boolean;
    glow? : number;
    colour? : [number, number, number];
    fanVertices? : number;
    shadowVertices? : number;
}

export interface FakeMemory {
    id : number;
    version : number;
}

export interface FrameSpec {
    sprites? : FakeSprite[];
    lights? : FakeLight[];
    memory? : FakeMemory[];
    fanVersion? : number;
    viewLeft? : number;
    viewTop? : number;
    zoom? : number;
    focusX? : number;
    focusY? : number;
}

export function fakeFrame(spec : FrameSpec = {}) : FrameData {
    const buffer = new ArrayBuffer(MEMORY_BYTES);
    const f32 = new Float32Array(buffer), i32 = new Int32Array(buffer), u32 = new Uint32Array(buffer), u8 = new Uint8Array(buffer);
    let next = 0;
    const claim = (words : number) => {
        const at = next;
        next += Math.max(words, 1);
        return at;
    };

    const sprites = spec.sprites ?? [];
    const spriteOffset = claim(sprites.length * FLOATS_PER_SPRITE);
    const runOffset = claim(sprites.length * INTS_PER_RUN);
    let runCount = 0;
    for (let i = 0; i < sprites.length; i++) {
        const texture = sprites[i].texture ?? 0, kind = sprites[i].kind ?? SpriteKind.SCENE;
        f32.set([0, 0, 0, sprites[i].normals ? 1 : 0, -20, -20, 40, 40, 0, 0, 1, 1, 1, 1, 1, 1], spriteOffset + i * FLOATS_PER_SPRITE);
        const last = runOffset + (runCount - 1) * INTS_PER_RUN;
        if (runCount > 0 && i32[last] === texture && i32[last + 2] === kind) {
            i32[last + 4]++;
            if (sprites[i].normals) i32[last + 1] = 1;
            continue;
        }
        i32.set([texture, sprites[i].normals ? 1 : 0, kind, i, 1], runOffset + runCount * INTS_PER_RUN);
        runCount++;
    }

    const lights = spec.lights ?? [];
    const lightOffset = claim(lights.length * FLOATS_PER_LIGHT);
    const fanFirstOffset = claim(lights.length), fanCountOffset = claim(lights.length);
    const shadowFirstOffset = claim(lights.length), shadowCountOffset = claim(lights.length);
    let fanFloats = 0, shadowFloats = 0, hasGlow = false;
    for (let i = 0; i < lights.length; i++) {
        const light = lights[i];
        const [r, g, b] = light.colour ?? [1, 1, 1];
        f32.set([light.x ?? 0, light.y ?? 0, light.radius ?? 500, 1, r, g, b, light.glow ?? 0, r, g, b, light.isSight ? 1 : 0, 1, 0, NO_CONE, NO_CONE, 1],
            lightOffset + i * FLOATS_PER_LIGHT);
        u32[fanFirstOffset + i] = fanFloats / 2;
        u32[fanCountOffset + i] = light.fanVertices ?? DEFAULT_FAN_VERTICES;
        fanFloats += (light.fanVertices ?? DEFAULT_FAN_VERTICES) * 2;
        u32[shadowFirstOffset + i] = shadowFloats / 2;
        u32[shadowCountOffset + i] = light.shadowVertices ?? 0;
        shadowFloats += (light.shadowVertices ?? 0) * 2;
        hasGlow ||= (light.glow ?? 0) > 0;
    }
    const fanOffset = claim(fanFloats), shadowOffset = claim(shadowFloats);

    const memory = spec.memory ?? [];
    const memoryQuadOffset = claim(memory.length * 2), memoryIdOffset = claim(memory.length), memoryVersionOffset = claim(memory.length);
    const memoryMaskOffset = claim(memory.length);
    for (let i = 0; i < memory.length; i++) {
        i32[memoryIdOffset + i] = memory[i].id;
        i32[memoryVersionOffset + i] = memory[i].version;
        u32[memoryMaskOffset + i] = claim(MEMORY_SIZE * MEMORY_SIZE / 4) * 4;
    }

    return {
        f32, i32, u32, u8,
        spriteOffset, spriteCount: sprites.length, runOffset, runCount,
        lightOffset, lightCount: lights.length, hasGlow,
        fanOffset, fanFloats, fanVersion: spec.fanVersion ?? 1, fanFirstOffset, fanCountOffset,
        shadowOffset, shadowFloats, shadowFirstOffset, shadowCountOffset,
        memoryCount: memory.length, memoryQuadOffset, memoryIdOffset, memoryVersionOffset, memoryMaskOffset,
        viewLeft: spec.viewLeft ?? -600, viewTop: spec.viewTop ?? -300, zoom: spec.zoom ?? 1, focusX: spec.focusX ?? 0, focusY: spec.focusY ?? 0,
    };
}

export class FakeTextures implements TextureLookup {
    #sources = new Map<number, TextureSource>();
    #normals = new Map<number, TextureSource>();

    sourceOf(id : number) {
        if (id < 0) return null;
        let source = this.#sources.get(id);
        if (source === undefined) {
            source = { width: 64, height: 64, name: `texture ${id}` } as unknown as TextureSource;
            this.#sources.set(id, source);
        }
        return source;
    }

    normalsOf(id : number) {
        let normals = this.#normals.get(id);
        if (normals === undefined) {
            normals = { width: 64, height: 64, name: `normals ${id}` } as unknown as TextureSource;
            this.#normals.set(id, normals);
        }
        return normals;
    }
}
