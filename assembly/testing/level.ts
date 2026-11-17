import { TILE_SIZE } from '../world/constants';
import { resetEverything } from '../game/reset';
import { MODE_AMBIENT } from '../game/state';
import { loadRows } from './worlds';

export const SCREEN_CENTRE_X: f64 = 600;
export const SCREEN_CENTRE_Y: f64 = 300;

export function freshLevel(rows: string[], mode: i32 = MODE_AMBIENT): void {
    resetEverything(mode, 7, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
    loadRows(rows);
}

export function tileCentre(tile: f64): f64 {
    return (tile + 0.5) * TILE_SIZE;
}

export function openRoom(size: i32): string[] {
    const rows: string[] = [];
    rows.push('#'.repeat(size));
    for (let i = 1; i < size - 1; i++) rows.push('#' + '.'.repeat(size - 2) + '#');
    rows.push('#'.repeat(size));
    return rows;
}
