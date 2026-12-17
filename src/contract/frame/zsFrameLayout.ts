export enum ZsSpriteKind {
    SCENE,
    SCENE_IN_SIGHT,
    ADDITIVE,
    ADDITIVE_IN_SIGHT,
}

export enum ZsSpriteAt {
    X,
    Y,
    ROTATION,
    LEFT,
    TOP,
    WIDTH,
    HEIGHT,
    ALPHA,
    SPRITE,
    KIND,
    SHADE,
}

export enum ZsShade {
    AS_PAINTED,
    BLACK,
}

export const FLOATS_PER_ZS_SPRITE : i32 = ZsSpriteAt.SHADE + 1;

export function isAdditiveKind(kind : i32) : boolean {
    return kind === ZsSpriteKind.ADDITIVE || kind === ZsSpriteKind.ADDITIVE_IN_SIGHT;
}

export function isInSightKind(kind : i32) : boolean {
    return kind === ZsSpriteKind.SCENE_IN_SIGHT || kind === ZsSpriteKind.ADDITIVE_IN_SIGHT;
}
