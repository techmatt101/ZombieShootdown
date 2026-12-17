export const FLOATS_PER_SPRITE = 16;
export const INTS_PER_RUN = 5;
export const FLOATS_PER_LIGHT = 20;
export const FLOATS_PER_MEMORY_QUAD = 2;

export enum SpriteKind {
    SCENE,
    SCENE_IN_SIGHT,
    ADDITIVE,
    ADDITIVE_IN_SIGHT,
}

export function isAdditiveKind(kind : SpriteKind) {
    return kind === SpriteKind.ADDITIVE || kind === SpriteKind.ADDITIVE_IN_SIGHT;
}

export interface FrameData {
    f32 : Float32Array;
    i32 : Int32Array;
    u32 : Uint32Array;
    u8 : Uint8Array;
    spriteOffset : number;
    spriteCount : number;
    runOffset : number;
    runCount : number;
    lightOffset : number;
    lightCount : number;
    hasGlow : boolean;
    fanOffset : number;
    fanFloats : number;
    fanVersion : number;
    fanFirstOffset : number;
    fanCountOffset : number;
    shadowOffset : number;
    shadowFloats : number;
    shadowFirstOffset : number;
    shadowCountOffset : number;
    memoryCount : number;
    memoryQuadOffset : number;
    memoryIdOffset : number;
    memoryVersionOffset : number;
    memoryMaskOffset : number;
    viewLeft : number;
    viewTop : number;
    zoom : number;
    focusX : number;
    focusY : number;
}

export function emptyFrame() : FrameData {
    const memory = new ArrayBuffer(16);
    return {
        f32: new Float32Array(memory),
        i32: new Int32Array(memory),
        u32: new Uint32Array(memory),
        u8: new Uint8Array(memory),
        spriteOffset: 0, spriteCount: 0, runOffset: 0, runCount: 0,
        lightOffset: 0, lightCount: 0, hasGlow: false,
        fanOffset: 0, fanFloats: 0, fanVersion: 0, fanFirstOffset: 0, fanCountOffset: 0,
        shadowOffset: 0, shadowFloats: 0, shadowFirstOffset: 0, shadowCountOffset: 0,
        memoryCount: 0, memoryQuadOffset: 0, memoryIdOffset: 0, memoryVersionOffset: 0, memoryMaskOffset: 0,
        viewLeft: 0, viewTop: 0, zoom: 1, focusX: 0, focusY: 0,
    };
}
