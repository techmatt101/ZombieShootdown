import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { CHUNK_SIZE, tileOf } from './constants';
import { findOpenFloorNear, foundX, foundY, pickRandomOpenFloorNear, pickSpawnPoint, pickedX, pickedY } from './openFloor';
import { isSolidTile } from './tileMap';
import { Random } from './random';
import { loadGenerated } from '../testing/worlds';

const CENTRE: f64 = CHUNK_SIZE / 2;

function isAmongFound(x: f64, y: f64, count: i32): bool {
    for (let i = 0; i < count; i++) {
        if (foundX[i] === x && foundY[i] === y) return true;
    }
    return false;
}

describe('open floor', () => {
    test('finds open floor within a radius', () => {
        loadGenerated(11, 1);
        const count = findOpenFloorNear(CENTRE, CENTRE, 300);
        expect(count).greaterThan(0);
        for (let i = 0; i < count; i++) {
            expect(Math.hypot(foundX[i] - CENTRE, foundY[i] - CENTRE)).lessThanOrEqual(300);
            expect(isSolidTile(tileOf(foundX[i]), tileOf(foundY[i]))).equal(false);
        }
    });

    test('picks a random one of those points, and none far from the world', () => {
        loadGenerated(11, 1);
        const count = findOpenFloorNear(CENTRE, CENTRE, 300);
        expect(pickRandomOpenFloorNear(CENTRE, CENTRE, 300, new Random(1))).equal(true);
        expect(isAmongFound(pickedX, pickedY, count)).equal(true);
        expect(pickRandomOpenFloorNear(1e7, 1e7, 10, new Random(1))).equal(false);
    });

    test('spawns the player on open floor in the starting chunk', () => {
        loadGenerated(11, 1);
        pickSpawnPoint();
        expect(pickedX).greaterThanOrEqual(0);
        expect(pickedX).lessThan(CHUNK_SIZE);
        expect(isSolidTile(tileOf(pickedX), tileOf(pickedY))).equal(false);
    });
});
