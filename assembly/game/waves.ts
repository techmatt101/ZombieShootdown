import { NO_ENTITY, AI, entityBound, isOn, moveTo, posX, posY } from '../entities/store';
import { clearPath } from '../entities/components';
import { spawnZombie } from '../entities/factories';
import { MAX_FOUND_FLOOR, findOpenFloorNear, foundX, foundY } from '../world/openFloor';
import { chunkOf } from '../world/constants';
import { isInCurrentOrUpcomingView } from './camera';
import { EVENT_WAVE_STARTED, pushEvent } from './events';
import { game } from './state';

const OFFSCREEN_SPAWN_MARGIN: f64 = 64;
const SPAWN_SEARCH_RADIUS: f64 = 1400;
const WAVE_GROWTH: f64 = 1.5;
const FIRST_WAVE_EXTRA: f64 = 3;
export const KILL_SCORE: i32 = 10;
export const WAVE_SCORE: i32 = 100;

const spawnX = new StaticArray<f64>(MAX_FOUND_FLOOR);
const spawnY = new StaticArray<f64>(MAX_FOUND_FLOOR);
const spawnDistance = new StaticArray<f64>(MAX_FOUND_FLOOR);
let spawnCount: i32 = 0;

export function startWaves(): void {
    spawnWave();
}

export function spawnWave(): void {
    game.wave++;
    const zombies = <i32>Math.trunc(<f64>game.wave * WAVE_GROWTH + FIRST_WAVE_EXTRA);
    findOffscreenSpawnPoints();
    for (let i = 0; i < zombies; i++) {
        const atX = spawnCount > 0 ? unchecked(spawnX[i % spawnCount]) : 0;
        const atY = spawnCount > 0 ? unchecked(spawnY[i % spawnCount]) : 0;
        spawnZombie(atX, atY, game.random);
    }
    game.zombiesLeftInWave = zombies;
    pushEvent(EVENT_WAVE_STARTED, game.wave, zombies, 0);
}

export function onWaveZombieKilled(): void {
    game.score += KILL_SCORE;
    game.zombiesLeftInWave--;
    if (game.zombiesLeftInWave === 0) {
        spawnWave();
        game.score += WAVE_SCORE;
    }
}

export function recycleZombiesLeftIn(cx: i32, cy: i32): void {
    let recycled = 0;
    let hasSearched = false;
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!isOn(id, AI)) continue;
        if (chunkOf(unchecked(posX[id])) !== cx || chunkOf(unchecked(posY[id])) !== cy) continue;
        if (!hasSearched) {
            findOffscreenSpawnPoints();
            hasSearched = true;
        }
        if (spawnCount === 0) continue;
        const point = recycled % spawnCount;
        moveTo(id, unchecked(spawnX[point]), unchecked(spawnY[point]));
        clearPath(id);
        recycled++;
    }
}

function findOffscreenSpawnPoints(): void {
    spawnCount = 0;
    const player = game.player;
    if (player === NO_ENTITY) return;
    const playerX = unchecked(posX[player]), playerY = unchecked(posY[player]);
    const open = findOpenFloorNear(playerX, playerY, SPAWN_SEARCH_RADIUS);
    for (let i = 0; i < open; i++) {
        const x = unchecked(foundX[i]), y = unchecked(foundY[i]);
        if (!isInCurrentOrUpcomingView(x, y, OFFSCREEN_SPAWN_MARGIN)) {
            unchecked(spawnX[spawnCount] = x);
            unchecked(spawnY[spawnCount] = y);
            spawnCount++;
        }
    }
    if (spawnCount > 0) {
        shuffleSpawnPoints();
        return;
    }
    for (let i = 0; i < open; i++) {
        insertFarthestFirst(i, unchecked(foundX[i]), unchecked(foundY[i]), Math.hypot(unchecked(foundX[i]) - playerX, unchecked(foundY[i]) - playerY));
    }
    spawnCount = open;
}

function shuffleSpawnPoints(): void {
    for (let i = spawnCount - 1; i > 0; i--) {
        const j = game.random.int(0, i);
        const x = unchecked(spawnX[i]), y = unchecked(spawnY[i]);
        unchecked(spawnX[i] = spawnX[j]);
        unchecked(spawnY[i] = spawnY[j]);
        unchecked(spawnX[j] = x);
        unchecked(spawnY[j] = y);
    }
}

function insertFarthestFirst(count: i32, x: f64, y: f64, distance: f64): void {
    let at = count;
    while (at > 0 && unchecked(spawnDistance[at - 1]) < distance) {
        unchecked(spawnDistance[at] = spawnDistance[at - 1]);
        unchecked(spawnX[at] = spawnX[at - 1]);
        unchecked(spawnY[at] = spawnY[at - 1]);
        at--;
    }
    unchecked(spawnDistance[at] = distance);
    unchecked(spawnX[at] = x);
    unchecked(spawnY[at] = y);
}

