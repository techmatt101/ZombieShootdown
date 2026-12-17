import { Random } from 'apparatus/contract/math/random';
import { ChunkDoor, FloorTest, isCornerVertex } from 'apparatus/contract/world/chunk';
import { FloorPlan } from 'apparatus/mapgen/sim/FloorPlan';
import { ChunkFloor } from 'apparatus/mapgen/sim/rasterise';

const FLOOR_ROTATIONS : number = 4;

function isOnDoor(door : ChunkDoor, x : number, y : number) : boolean {
    return door.isHorizontal
        ? y === door.y && x >= door.x && x < door.x + door.width
        : x === door.x && y >= door.y && y < door.y + door.width;
}

function isOnAnyDoor(doors : ChunkDoor[], x : number, y : number) : boolean {
    for (let i = 0; i < doors.length; i++) {
        if (isOnDoor(doors[i], x, y)) return true;
    }
    return false;
}

class LightThroughShutDoors implements FloorTest {
    private plan : FloorPlan;
    private doors : ChunkDoor[];

    constructor(plan : FloorPlan, doors : ChunkDoor[]) {
        this.plan = plan;
        this.doors = doors;
    }

    isFloor(x : number, y : number) : boolean {
        return this.plan.isFloor(x, y) && !isOnAnyDoor(this.doors, x, y);
    }
}

export class ZsChunkFloor implements ChunkFloor {
    private plan : FloorPlan;
    private doors : ChunkDoor[];
    private random : Random;
    private lightThrough : LightThroughShutDoors;

    constructor(plan : FloorPlan, doors : ChunkDoor[], random : Random) {
        this.plan = plan;
        this.doors = doors;
        this.random = random;
        this.lightThrough = new LightThroughShutDoors(plan, doors);
    }

    isFloor(x : number, y : number) : boolean {
        return this.plan.isFloor(x, y);
    }

    isDoorTile(x : number, y : number) : boolean {
        return isOnAnyDoor(this.doors, x, y);
    }

    isCorner(x : number, y : number) : boolean {
        return isCornerVertex(this.lightThrough, x, y);
    }

    floorRotation(x : number, y : number) : number {
        return this.random.int(0, FLOOR_ROTATIONS - 1);
    }
}
