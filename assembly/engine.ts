import { loadedChunkCount } from './world/chunks';
import { AI, COLLISION, NO_ENTITY, alive, entityBound, height, kind, liveEntityCount, posX, posY, setEnabled, width } from './entities/store';
import { doorOpen, health } from './entities/components';
import { spawnBunny } from './entities/factories';
import { registerTexture as storeTextureSize } from './render/textures';
import { pairsTested } from './systems/collision';
import { isPointerShown, pointerX, pointerY } from './systems/control';
import { camera, focusX, focusY, setScreenCentre as moveScreenCentre, zoomBy as zoomCamera } from './game/camera';
import { clearEvents as forgetEvents, events, pendingEventCount } from './game/events';
import { game } from './game/state';
import { input } from './game/input';
import { startSession, stepSession } from './game/session';
import { MODE_BUNNIES } from './game/state';
import {
    buildFrame as buildFrameOutput, fanCount, fanFirst, fanFloatsQueued, fans, fansVersion, lights, lightsGlow, lightsQueued, markChunkBitmapReady,
    memoriesQueued, memoryIds, memoryMasks, memoryQuads, memoryVersions, runs, runsQueued, shadowCount, shadowFirst, shadowFloatsQueued, shadows,
    sprites, spritesQueued,
} from './render/frame';
import { buildDebugShapes, debugShapeCount, debugShapes, lightPointCount } from './render/debug';
import { MEMORY_SIZE } from './lighting/mapMemory';

const NO_DOOR_NEARBY: i32 = -1;

export function init(seed: i32, mode: i32, screenCentreX: f64, screenCentreY: f64): void {
    startSession(seed, mode, screenCentreX, screenCentreY);
}

export function step(dt: f64): void {
    stepSession(dt);
}

export function inputPointer(): usize {
    return changetype<usize>(input);
}

export function registerTexture(id: i32, sheetWidth: f64, sheetHeight: f64, hasNormals: bool): void {
    storeTextureSize(id, sheetWidth, sheetHeight, hasNormals);
}

export function setScreenCentre(x: f64, y: f64): void {
    moveScreenCentre(x, y);
}

export function zoomBy(amount: f64): void {
    zoomCamera(amount);
}

export function addBunnies(count: i32): void {
    for (let i = 0; i < count; i++) {
        spawnBunny(0, 0);
    }
}

export function score(): i32 {
    return game.score;
}

export function wave(): i32 {
    return game.wave;
}

export function isGameOver(): bool {
    return game.isOver;
}

export function playerHealth(): f64 {
    return game.player === NO_ENTITY ? 0 : unchecked(health[game.player]);
}

export function nearbyDoorState(): i32 {
    const door = game.nearbyDoor;
    if (door === NO_ENTITY || !unchecked(alive[door])) return NO_DOOR_NEARBY;
    return unchecked(doorOpen[door]) ? 1 : 0;
}

export function pointerWorldX(): f64 {
    return pointerX;
}

export function pointerWorldY(): f64 {
    return pointerY;
}

export function pointerShown(): bool {
    return isPointerShown;
}

export function cameraX(): f64 { return camera.x; }
export function cameraY(): f64 { return camera.y; }
export function cameraZoom(): f64 { return camera.zoom; }
export function viewLeft(): f64 { return camera.left; }
export function viewTop(): f64 { return camera.top; }
export function halfViewWidth(): f64 { return camera.halfViewWidth; }
export function halfViewHeight(): f64 { return camera.halfViewHeight; }
export function focusWorldX(): f64 { return focusX(); }
export function focusWorldY(): f64 { return focusY(); }

export function eventsPointer(): usize {
    return changetype<usize>(events);
}

export function eventCount(): i32 {
    return pendingEventCount();
}

export function clearEvents(): void {
    forgetEvents();
}

export function entityCount(): i32 {
    return liveEntityCount();
}

export function chunkCount(): i32 {
    return loadedChunkCount();
}

export function collisionPairs(): i32 {
    return pairsTested();
}

export function setNoClip(isOn: bool): void {
    if (game.player !== NO_ENTITY) setEnabled(game.player, COLLISION, !isOn);
}

export function entityAt(x: f64, y: f64): i32 {
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!unchecked(alive[id]) || id === game.torch) continue;
        const halfWidth = unchecked(width[id]) / 2, halfHeight = unchecked(height[id]) / 2;
        if (Math.abs(x - unchecked(posX[id])) <= halfWidth && Math.abs(y - unchecked(posY[id])) <= halfHeight) return id;
    }
    return NO_ENTITY;
}

export function entityKind(id: i32): i32 {
    return id === NO_ENTITY ? 0 : <i32>unchecked(kind[id]);
}

export function takeControl(id: i32): void {
    if (id === NO_ENTITY || !unchecked(alive[id])) return;
    game.controlled = id;
    setEnabled(id, AI, false);
}

export function buildFrame(): void {
    buildFrameOutput(game.mode !== MODE_BUNNIES);
}

export function spritesPointer(): usize { return changetype<usize>(sprites); }
export function spriteCount(): i32 { return spritesQueued(); }
export function runsPointer(): usize { return changetype<usize>(runs); }
export function runCount(): i32 { return runsQueued(); }
export function lightsPointer(): usize { return changetype<usize>(lights); }
export function lightCount(): i32 { return lightsQueued(); }
export function hasGlow(): bool { return lightsGlow(); }
export function fansPointer(): usize { return changetype<usize>(fans); }
export function fanFloats(): i32 { return fanFloatsQueued(); }
export function fanVersion(): i32 { return fansVersion(); }
export function fanFirstPointer(): usize { return changetype<usize>(fanFirst); }
export function fanCountPointer(): usize { return changetype<usize>(fanCount); }
export function shadowsPointer(): usize { return changetype<usize>(shadows); }
export function shadowFloats(): i32 { return shadowFloatsQueued(); }
export function shadowFirstPointer(): usize { return changetype<usize>(shadowFirst); }
export function shadowCountPointer(): usize { return changetype<usize>(shadowCount); }
export function memoryCount(): i32 { return memoriesQueued(); }
export function memoryQuadsPointer(): usize { return changetype<usize>(memoryQuads); }
export function memoryIdsPointer(): usize { return changetype<usize>(memoryIds); }
export function memoryVersionsPointer(): usize { return changetype<usize>(memoryVersions); }
export function memoryMasksPointer(): usize { return changetype<usize>(memoryMasks); }
export function memorySize(): i32 { return MEMORY_SIZE; }

export function chunkBitmapReady(slot: i32, cx: i32, cy: i32): bool {
    return markChunkBitmapReady(slot, cx, cy);
}

export function buildDebug(): void {
    buildDebugShapes();
}

export function debugPointer(): usize { return changetype<usize>(debugShapes); }
export function debugCount(): i32 { return debugShapeCount(); }
export function lightPoints(): i32 { return lightPointCount(); }
