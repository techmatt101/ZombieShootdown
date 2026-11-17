import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { TILE_SIZE, tileOf } from './constants';
import { isSolidTile } from './tileMap';
import { castRay, hasClearLine } from './raycast';
import { Random } from './random';
import { loadGenerated, loadRows } from '../testing/worlds';

const MAX_DISTANCE: f64 = 900;
const WORLD_SPAN: f64 = 16 * TILE_SIZE * 3;

function bruteForceDistance(ox: f64, oy: f64, dx: f64, dy: f64): f64 {
    let nearest = MAX_DISTANCE;
    const minTileX = tileOf(Math.min(ox, ox + dx * MAX_DISTANCE)) - 1;
    const maxTileX = tileOf(Math.max(ox, ox + dx * MAX_DISTANCE)) + 1;
    const minTileY = tileOf(Math.min(oy, oy + dy * MAX_DISTANCE)) - 1;
    const maxTileY = tileOf(Math.max(oy, oy + dy * MAX_DISTANCE)) + 1;
    for (let ty = minTileY; ty <= maxTileY; ty++) {
        for (let tx = minTileX; tx <= maxTileX; tx++) {
            if (!isSolidTile(tx, ty)) continue;
            const left = <f64>tx * TILE_SIZE, right = left + TILE_SIZE, top = <f64>ty * TILE_SIZE, bottom = top + TILE_SIZE;
            const entryX = dx === 0 ? -Infinity : Math.min((left - ox) / dx, (right - ox) / dx);
            const exitX = dx === 0 ? (ox >= left && ox <= right ? Infinity : -Infinity) : Math.max((left - ox) / dx, (right - ox) / dx);
            const entryY = dy === 0 ? -Infinity : Math.min((top - oy) / dy, (bottom - oy) / dy);
            const exitY = dy === 0 ? (oy >= top && oy <= bottom ? Infinity : -Infinity) : Math.max((top - oy) / dy, (bottom - oy) / dy);
            const entry = Math.max(Math.max(entryX, entryY), 0);
            const exit = Math.min(exitX, exitY);
            if (entry <= exit && entry < nearest) nearest = entry;
        }
    }
    return nearest;
}

describe('castRay', () => {
    test('matches a brute-force tile intersection on random rays', () => {
        loadGenerated(77, 2);
        const random = new Random(5);
        let checked = 0;
        while (checked < 2000) {
            const ox = (random.next() - 0.5) * WORLD_SPAN;
            const oy = (random.next() - 0.5) * WORLD_SPAN;
            if (isSolidTile(tileOf(ox), tileOf(oy))) continue;
            const angle = random.next() * Math.PI * 2;
            const dx = Math.cos(angle), dy = Math.sin(angle);
            expect(castRay(ox, oy, dx, dy, MAX_DISTANCE)).closeTo(bruteForceDistance(ox, oy, dx, dy), 1e-6);
            checked++;
        }
    });

    test('returns zero when starting inside a solid tile', () => {
        loadRows(['#']);
        expect(castRay(10, 10, 1, 0, MAX_DISTANCE)).equal(0);
    });

    test('stops at max distance in open space', () => {
        loadRows(['................', '................', '................', '................', '................', '................', '................', '................', '................', '................']);
        expect(castRay(200, 200, 0.6, 0.8, 100)).equal(100);
    });
});

describe('hasClearLine', () => {
    test('is blocked by a wall between the points and clear otherwise', () => {
        loadRows([
            '............',
            '.....#......',
            '.....#......',
            '.....#......',
            '............',
        ]);
        expect(hasClearLine(TILE_SIZE * 1.5, TILE_SIZE * 2.5, TILE_SIZE * 10.5, TILE_SIZE * 2.5)).equal(false);
        expect(hasClearLine(TILE_SIZE * 1.5, TILE_SIZE * 1.5, TILE_SIZE * 4.5, TILE_SIZE * 3.5)).equal(true);
    });
});
