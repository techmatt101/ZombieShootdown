import { describe, expect, it } from 'vitest';
import { TilePoint } from 'apparatus/contract/world/chunk';
import { CHUNK_TILES, tileIndex } from 'apparatus/contract/world/constants';
import { Room } from 'apparatus/contract/world/rooms';
import { FloorPlan } from 'apparatus/mapgen/sim/FloorPlan';
import { ChunkOpenings } from 'apparatus/contract/world/chunk';
import { ToNearestRoomCentre, connectRooms, nearestRoomTo, stableHypot } from './corridors';

function room(x : number, y : number, width : number, height : number) : Room {
    const made = new Room();
    made.x = x;
    made.y = y;
    made.width = width;
    made.height = height;
    return made;
}

function point(x : number, y : number) : TilePoint {
    const made = new TilePoint();
    made.x = x;
    made.y = y;
    return made;
}

function shutChunk() : FloorPlan {
    const openings = new ChunkOpenings();
    openings.top = null;
    openings.bottom = null;
    openings.left = null;
    openings.right = null;
    return new FloorPlan(openings);
}

describe('stableHypot', () => {
    it('measures as the browser\'s Math.hypot does', () => {
        const sides = [[0, 0], [3, 4], [-3, 4], [0.5, 7.25], [1e-3, 12], [6.5, -6.5]];
        for (let i = 0; i < sides.length; i++) {
            expect(stableHypot(sides[i][0], sides[i][1])).toBe(Math.hypot(sides[i][0], sides[i][1]));
        }
    });
});

describe('nearestRoomTo', () => {
    it('picks the room whose middle is nearest, the first of a tie', () => {
        const left = room(1, 1, 4, 4);
        const right = room(9, 1, 4, 4);
        expect(nearestRoomTo([left, right], 2, 2)).toBe(left);
        expect(nearestRoomTo([left, right], 12, 2)).toBe(right);
        expect(nearestRoomTo([left, right], 7, 3)).toBe(left);
    });
});

describe('ToNearestRoomCentre', () => {
    it('runs a corridor to the nearest room\'s centre, set back by the corridor\'s width', () => {
        const end = new ToNearestRoomCentre([room(1, 1, 4, 4), room(8, 8, 6, 6)]);
        expect(end.endFor(point(12, 14), 2)).toEqual(point(10, 10));
        expect(end.endFor(point(1, 0), 3)).toEqual(point(1, 1));
    });
});

describe('connectRooms', () => {
    it('carves an L of floor from one room\'s centre to the other\'s', () => {
        const plan = shutChunk();
        connectRooms(plan, room(1, 1, 4, 4), room(9, 9, 4, 4), 2, false);
        let floor = 0;
        for (let i = 0; i < CHUNK_TILES * CHUNK_TILES; i++) floor += plan.floor[i];
        expect(floor).toBeGreaterThan(0);
        expect(plan.floor[tileIndex(2, 2)]).toBe(1);
        expect(plan.floor[tileIndex(10, 2)]).toBe(1);
        expect(plan.floor[tileIndex(10, 10)]).toBe(1);
        expect(plan.floor[tileIndex(2, 10)]).toBe(0);
    });
});
