import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { DOOR, FLOOR, ROCK, TILE_SIZE } from './constants';
import { releaseSlot, slotAt } from './chunks';
import { isSolidTile, setTile, tileAt, tileMapVersion } from './tileMap';
import { castRay, hasClearLine } from './raycast';
import { loadRows } from '../testing/worlds';

const ROOM: string[] = [
    '#####',
    '#...#',
    '#.D.#',
    '#...#',
    '#####',
];

function centreOf(tile: i32): f64 {
    return (<f64>tile + 0.5) * TILE_SIZE;
}

describe('TileMap', () => {
    test('reads tiles and treats anything not floor, or not loaded, as solid', () => {
        loadRows(ROOM);
        expect(tileAt(1, 1)).equal(FLOOR);
        expect(tileAt(2, 2)).equal(DOOR);
        expect(isSolidTile(1, 1)).equal(false);
        expect(isSolidTile(2, 2)).equal(true);
        expect(isSolidTile(0, 0)).equal(true);
        expect(tileAt(-40, 900)).equal(ROCK);
        expect(isSolidTile(-40, 900)).equal(true);
    });

    test('writes tiles and bumps its version so caches refresh', () => {
        loadRows(ROOM);
        const before = tileMapVersion();
        setTile(2, 2, FLOOR);
        expect(isSolidTile(2, 2)).equal(false);
        expect(tileMapVersion()).greaterThan(before);
    });

    test('forgets a chunk once it is unloaded', () => {
        loadRows(ROOM);
        expect(tileAt(1, 1)).equal(FLOOR);
        releaseSlot(slotAt(0, 0));
        expect(tileAt(1, 1)).equal(ROCK);
    });

    test('sees across open floor but not through solid tiles', () => {
        loadRows(ROOM);
        expect(hasClearLine(centreOf(1), centreOf(1), centreOf(3), centreOf(1))).equal(true);
        expect(hasClearLine(centreOf(2), centreOf(1), centreOf(2), centreOf(3))).equal(false);
        expect(castRay(centreOf(1), centreOf(1), 1, 0, 1000)).closeTo(TILE_SIZE * 2.5, 1e-9);
    });
});
