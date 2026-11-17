import {
    FLOATS_PER_LAMP_SPAWN, FLOATS_PER_WALL_LIGHT_SPAWN, INTS_PER_DOOR, doorCount, doors, lampSpawnFloatCount, lampSpawns,
    wallLightSpawnFloatCount, wallLightSpawns,
} from '../world/generateChunk';
import { KIND_DOOR, KIND_LAMP, KIND_WALL_LIGHT, NO_ENTITY, alive, entityBound, homeSlot, kind, posX, posY, removeNow, spawnKey } from '../entities/store';
import { doorOpen, lampBroken } from '../entities/components';
import { spawnDoor, spawnLamp, spawnWallLight } from '../entities/factories';
import { setDoorOpen } from '../systems/doors';
import { TAG_DOOR, TAG_LAMP, TAG_WALL_LIGHT, spawnKeyOf } from './spawnKeys';

class RememberedLamp {
    constructor(public x: f64, public y: f64, public isBroken: bool) {}
}

const openDoorKeys = new Set<u64>();
const rememberedLamps = new Map<u64, RememberedLamp>();
const brokenWallLightKeys = new Set<u64>();

export function clearSpawners(): void {
    openDoorKeys.clear();
    rememberedLamps.clear();
    brokenWallLightKeys.clear();
}

function belongTo(id: i32, slot: i32, key: u64): void {
    if (id === NO_ENTITY) return;
    unchecked(homeSlot[id] = slot);
    unchecked(spawnKey[id] = key);
}

export function populateChunk(slot: i32, cx: i32, cy: i32): void {
    placeDoors(slot, cx, cy);
    placeLamps(slot, cx, cy);
    mountWallLights(slot, cx, cy);
}

function placeDoors(slot: i32, cx: i32, cy: i32): void {
    const count = doorCount();
    for (let i = 0; i < count; i++) {
        const side = unchecked(doors[i * INTS_PER_DOOR]);
        const key = spawnKeyOf(cx, cy, TAG_DOOR, side);
        const isOpen = openDoorKeys.has(key);
        const door = spawnDoor(cx, cy, side, unchecked(doors[i * INTS_PER_DOOR + 1]), unchecked(doors[i * INTS_PER_DOOR + 2]), isOpen);
        if (door === NO_ENTITY) continue;
        setDoorOpen(door, isOpen);
        belongTo(door, slot, key);
    }
}

function placeLamps(slot: i32, cx: i32, cy: i32): void {
    const floats = lampSpawnFloatCount();
    for (let i = 0; i < floats; i += FLOATS_PER_LAMP_SPAWN) {
        const key = spawnKeyOf(cx, cy, TAG_LAMP, i / FLOATS_PER_LAMP_SPAWN);
        let x = <f64>unchecked(lampSpawns[i]), y = <f64>unchecked(lampSpawns[i + 1]);
        let isBroken = false;
        if (rememberedLamps.has(key)) {
            const remembered = rememberedLamps.get(key);
            x = remembered.x;
            y = remembered.y;
            isBroken = remembered.isBroken;
        }
        belongTo(spawnLamp(x, y, <f64>unchecked(lampSpawns[i + 2]), isBroken), slot, key);
    }
}

function mountWallLights(slot: i32, cx: i32, cy: i32): void {
    const floats = wallLightSpawnFloatCount();
    for (let i = 0; i < floats; i += FLOATS_PER_WALL_LIGHT_SPAWN) {
        const key = spawnKeyOf(cx, cy, TAG_WALL_LIGHT, i / FLOATS_PER_WALL_LIGHT_SPAWN);
        const wallLight = spawnWallLight(<f64>unchecked(wallLightSpawns[i]), <f64>unchecked(wallLightSpawns[i + 1]),
            <f64>unchecked(wallLightSpawns[i + 2]), <f64>unchecked(wallLightSpawns[i + 3]), brokenWallLightKeys.has(key));
        belongTo(wallLight, slot, key);
    }
}

export function depopulateChunk(slot: i32): void {
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!unchecked(alive[id]) || unchecked(homeSlot[id]) !== slot) continue;
        const entityKind = unchecked(kind[id]);
        const key = unchecked(spawnKey[id]);
        if (entityKind === KIND_LAMP) {
            rememberedLamps.set(key, new RememberedLamp(unchecked(posX[id]), unchecked(posY[id]), unchecked(lampBroken[id])));
        } else if (entityKind === KIND_WALL_LIGHT) {
            if (unchecked(lampBroken[id])) brokenWallLightKeys.add(key);
        } else if (entityKind !== KIND_DOOR) {
            continue;
        }
        removeNow(id);
    }
}

export function rememberDoor(door: i32): void {
    const key = unchecked(spawnKey[door]);
    if (unchecked(doorOpen[door])) {
        openDoorKeys.add(key);
    } else {
        openDoorKeys.delete(key);
    }
}
