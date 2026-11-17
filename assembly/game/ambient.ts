import { zombieSpawnFloatCount, zombieSpawns } from '../world/generateChunk';
import { chunkOf } from '../world/constants';
import { AI, NO_ENTITY, entityBound, isOn, posX, posY, removeNow, spawnKey } from '../entities/store';
import { spawnZombie } from '../entities/factories';
import { TAG_ZOMBIE, spawnKeyOf } from './spawnKeys';
import { game } from './state';

export const KILL_SCORE: i32 = 10;

const aliveBySpawn = new Set<u64>();
const killedSpawns = new Set<u64>();

export function clearAmbient(): void {
    aliveBySpawn.clear();
    killedSpawns.clear();
}

export function populateWithZombies(cx: i32, cy: i32): void {
    const floats = zombieSpawnFloatCount();
    for (let i = 0; i < floats; i += 2) {
        const key = spawnKeyOf(cx, cy, TAG_ZOMBIE, i / 2);
        if (killedSpawns.has(key) || aliveBySpawn.has(key)) continue;
        const zombie = spawnZombie(<f64>unchecked(zombieSpawns[i]), <f64>unchecked(zombieSpawns[i + 1]), game.random);
        if (zombie === NO_ENTITY) continue;
        unchecked(spawnKey[zombie] = key);
        aliveBySpawn.add(key);
    }
}

export function releaseZombiesIn(cx: i32, cy: i32): void {
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!isOn(id, AI)) continue;
        if (chunkOf(unchecked(posX[id])) !== cx || chunkOf(unchecked(posY[id])) !== cy) continue;
        aliveBySpawn.delete(unchecked(spawnKey[id]));
        removeNow(id);
    }
}

export function onAmbientZombieKilled(zombie: i32): void {
    const key = unchecked(spawnKey[zombie]);
    killedSpawns.add(key);
    aliveBySpawn.delete(key);
    game.score += KILL_SCORE;
}

export function aliveSpawnCount(): i32 {
    return aliveBySpawn.size;
}
