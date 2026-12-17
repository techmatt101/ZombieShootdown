import { TilePoint } from 'apparatus/contract/world/chunk';
import { Room } from 'apparatus/contract/world/rooms';
import { FloorPlan } from 'apparatus/mapgen/sim/FloorPlan';
import { CorridorEnd, roomCentre } from 'apparatus/mapgen/sim/roomPacking';

const MIDDLE : number = 0.5;

export function stableHypot(a : number, b : number) : number {
    const absA = Math.abs(a);
    const absB = Math.abs(b);
    const largest = Math.max(absA, absB);
    if (largest === 0) return 0;
    const scaledA = absA / largest;
    const scaledB = absB / largest;
    return Math.sqrt(scaledA * scaledA + scaledB * scaledB) * largest;
}

export function distanceToRoomMiddle(room : Room, x : number, y : number) : number {
    return stableHypot(room.x + room.width * MIDDLE - x, room.y + room.height * MIDDLE - y);
}

export function nearestRoomTo(rooms : Room[], x : number, y : number) : Room {
    let nearest = rooms[0];
    for (let i = 1; i < rooms.length; i++) {
        if (distanceToRoomMiddle(rooms[i], x, y) < distanceToRoomMiddle(nearest, x, y)) {
            nearest = rooms[i];
        }
    }
    return nearest;
}

export function connectRooms(plan : FloorPlan, from : Room, to : Room, width : number, verticalFirst : boolean) : void {
    plan.carveCorridor(roomCentre(from, width), roomCentre(to, width), width, verticalFirst);
}

export class ToNearestRoomCentre implements CorridorEnd {
    private rooms : Room[];

    constructor(rooms : Room[]) {
        this.rooms = rooms;
    }

    endFor(start : TilePoint, width : number) : TilePoint {
        return roomCentre(nearestRoomTo(this.rooms, start.x, start.y), width);
    }
}
