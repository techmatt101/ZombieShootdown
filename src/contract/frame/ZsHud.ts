export enum ZsHudAt {
    SCORE,
    WAVE,
    HEALTH,
    IS_OVER,
    NEARBY_DOOR,
    POINTER_SHOWN,
    POINTER_X,
    POINTER_Y,
    CAMERA_X,
    CAMERA_Y,
    ZOOM,
    VIEW_LEFT,
    VIEW_TOP,
    HALF_VIEW_WIDTH,
    HALF_VIEW_HEIGHT,
    SCREEN_CENTRE_X,
    SCREEN_CENTRE_Y,
    HAS_TARGET,
    TARGET_X,
    TARGET_Y,
    FOCUS_X,
    FOCUS_Y,
    ENTITY_COUNT,
    CHUNK_COUNT,
    COLLISION_PAIRS,
    LIGHT_POINTS,
    COUNT,
}

export enum ZsNearbyDoor {
    NONE = -1,
    CLOSED = 0,
    OPEN = 1,
}

export class ZsHud {
    numbers : Float64Array = new Float64Array(ZsHudAt.COUNT);
}
