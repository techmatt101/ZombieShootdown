import { ChunkDoor } from 'apparatus/contract/world/chunk';
import { DoorStyle } from 'apparatus/sim/doors/DoorFactory';
import { NO_DOOR_TAG } from 'apparatus/sim/doors/Door';
import { DoorSpawnerOptions } from 'apparatus/sim/doors/DoorSpawner';
import { DOOR_SIDE_LEFT, DOOR_SIDE_TOP, MAX_DOOR_WIDTH, MIN_DOOR_WIDTH, doorTexture, spriteOf } from '../../contract/sprites/zsSprites';

const NO_FRAMES : number[] = [];

function framesFor(side : i32, width : i32) : number[] {
    return [spriteOf(doorTexture(side, width, false), 0), spriteOf(doorTexture(side, width, true), 0)];
}

function allFrames() : number[][] {
    const frames : number[][] = [];
    for (let side = DOOR_SIDE_TOP; side <= DOOR_SIDE_LEFT; side++) {
        for (let width = MIN_DOOR_WIDTH; width <= MAX_DOOR_WIDTH; width++) frames.push(framesFor(side, width));
    }
    return frames;
}

const DOOR_FRAMES : number[][] = allFrames();

class ZsDoorStyle implements DoorStyle {
    frames(doorway : ChunkDoor) : number[] {
        const width = i32(doorway.width);
        if (width < MIN_DOOR_WIDTH || width > MAX_DOOR_WIDTH) return NO_FRAMES;
        const side = doorway.isHorizontal ? DOOR_SIDE_TOP : DOOR_SIDE_LEFT;
        return DOOR_FRAMES[side * (MAX_DOOR_WIDTH - MIN_DOOR_WIDTH + 1) + width - MIN_DOOR_WIDTH];
    }

    tag(doorway : ChunkDoor) : number {
        return NO_DOOR_TAG;
    }

    isHidden(doorway : ChunkDoor) : boolean {
        return false;
    }
}

export const ZS_DOORS : DoorStyle = new ZsDoorStyle();

export function zsDoorOptions() : DoorSpawnerOptions {
    const options = new DoorSpawnerOptions();
    options.togglesWhenUsed = true;
    options.pushesCloserOut = true;
    options.snaps = true;
    return options;
}
