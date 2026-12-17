import { Entity, EntityKind } from './core/Entity';
import { DebugColour, DebugShapes } from './core/render/DebugShapes';
import { FrameBuilder } from './core/render/FrameBuilder';
import { registerTexture as rememberTextureSize } from './core/render/textures';
import { BunnyTesterGame } from './game/BunnyTesterGame';
import { Game, GameMode } from './game/Game';
import { Scene } from './game/Scene';
import { INPUT_FIELDS } from './lib/InputState';
import { MEMORY_SIZE } from './lighting/MapMemory';

const NO_ENTITY: i32 = -1;
const NO_DOOR_NEARBY: i32 = -1;
const CAMERA_DOT: f64 = 5;

const inputBuffer = new StaticArray<f64>(INPUT_FIELDS);
const frame = new FrameBuilder();
const debug = new DebugShapes();
let scene: Scene | null = null;
let game: Game | null = null;
let bunnies: BunnyTesterGame | null = null;

function currentScene(): Scene {
    return scene!;
}

export function init(seed: i32, mode: i32, screenCentreX: f64, screenCentreY: f64): void {
    game = null;
    bunnies = null;
    if (mode === GameMode.BUNNIES) {
        const bunnyGame = new BunnyTesterGame(screenCentreX, screenCentreY);
        bunnies = bunnyGame;
        scene = bunnyGame;
        return;
    }
    const newGame = new Game(seed, mode, screenCentreX, screenCentreY);
    game = newGame;
    scene = newGame;
}

export function step(dt: f64): void {
    const current = currentScene();
    current.input.readFrom(inputBuffer);
    current.update(dt);
}

export function inputPointer(): usize { return changetype<usize>(inputBuffer); }

export function registerTexture(id: i32, sheetWidth: f64, sheetHeight: f64, hasNormals: bool): void {
    rememberTextureSize(id, sheetWidth, sheetHeight, hasNormals);
}

export function setScreenCentre(x: f64, y: f64): void { currentScene().camera.setScreenCentre(x, y); }
export function zoomBy(amount: f64): void { currentScene().camera.zoomBy(amount); }

export function addBunnies(count: i32): void {
    if (bunnies !== null) bunnies!.addBunnies(count);
}

export function score(): i32 { return game !== null ? game!.logic.score : 0; }
export function wave(): i32 { return game !== null ? game!.logic.wave : 0; }
export function isGameOver(): bool { return game !== null && game!.isOver; }

export function playerHealth(): f64 {
    return game !== null ? game!.player.components.health!.value : 0;
}

export function nearbyDoorState(): i32 {
    if (game === null) return NO_DOOR_NEARBY;
    const target = game!.player.components.interactor!.target;
    if (target === null || target.components.door === null) return NO_DOOR_NEARBY;
    return target.components.door!.isOpen ? 1 : 0;
}

export function pointerWorldX(): f64 { return game !== null ? game!.pointer.pos.x : 0; }
export function pointerWorldY(): f64 { return game !== null ? game!.pointer.pos.y : 0; }
export function pointerShown(): bool { return game !== null && game!.pointer.components.pointer!.isShown; }

export function cameraX(): f64 { return currentScene().camera.pos.x; }
export function cameraY(): f64 { return currentScene().camera.pos.y; }
export function cameraZoom(): f64 { return currentScene().camera.zoom; }
export function viewLeft(): f64 { return currentScene().camera.view.left; }
export function viewTop(): f64 { return currentScene().camera.view.top; }
export function halfViewWidth(): f64 { return currentScene().camera.halfView.x; }
export function halfViewHeight(): f64 { return currentScene().camera.halfView.y; }
export function focusWorldX(): f64 { return currentScene().camera.focus.x; }
export function focusWorldY(): f64 { return currentScene().camera.focus.y; }

export function eventsPointer(): usize { return changetype<usize>(currentScene().events.data); }
export function eventCount(): i32 { return currentScene().events.count; }
export function clearEvents(): void { currentScene().events.clear(); }

export function entityCount(): i32 {
    const entities = currentScene().entities();
    let count = 0;
    for (let i = 0; i < entities.length; i++) {
        if (unchecked(entities[i]).active) count++;
    }
    return count;
}

export function chunkCount(): i32 {
    const chunks = currentScene().chunks;
    return chunks !== null ? chunks.loadedCount : 0;
}

export function collisionPairs(): i32 { return game !== null ? game!.collisionSystem.pairsTested : 0; }

export function lightPoints(): i32 {
    const lighting = currentScene().lighting;
    return lighting !== null ? lighting.pointCount : 0;
}

export function setNoClip(isOn: bool): void {
    if (game !== null) game!.player.components.collision!.active = !isOn;
}

function findEntity(id: i32): Entity | null {
    const entities = currentScene().entities();
    for (let i = 0; i < entities.length; i++) {
        if (unchecked(entities[i]).id === id) return unchecked(entities[i]);
    }
    return null;
}

export function entityAt(x: f64, y: f64): i32 {
    const entities = currentScene().entities();
    for (let i = entities.length - 1; i >= 0; i--) {
        const entity = unchecked(entities[i]);
        const box = entity.geometry;
        if (entity.active && box.width > 0 && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return entity.id;
    }
    return NO_ENTITY;
}

export function entityKind(id: i32): i32 {
    const entity = findEntity(id);
    return entity !== null ? <i32>entity.kind : <i32>EntityKind.NONE;
}

export function movePlayerTo(x: f64, y: f64): void {
    if (game === null) return;
    const player = game!.player;
    player.pos.x = x;
    player.pos.y = y;
    player.components.movement!.clearPath();
}

export function takeControl(id: i32): void {
    const entity = findEntity(id);
    if (game === null || entity === null) return;
    game!.player.components.controller!.setEntity(entity);
    const ai = entity.components.ai;
    if (ai !== null) ai.active = false;
}

export function buildFrame(): void { frame.build(currentScene()); }
export function spritesPointer(): usize { return changetype<usize>(frame.sprites); }
export function spriteCount(): i32 { return frame.spriteCount; }
export function runsPointer(): usize { return changetype<usize>(frame.runs); }
export function runCount(): i32 { return frame.runCount; }
export function lightsPointer(): usize { return changetype<usize>(frame.lights); }
export function lightCount(): i32 { return frame.lightCount; }
export function hasGlow(): bool { return frame.hasGlow; }
export function fansPointer(): usize { return changetype<usize>(frame.fans); }
export function fanFloats(): i32 { return frame.fanFloats; }
export function fanVersion(): i32 { return frame.fanVersion; }
export function fanFirstPointer(): usize { return changetype<usize>(frame.fanFirst); }
export function fanCountPointer(): usize { return changetype<usize>(frame.fanCount); }
export function shadowsPointer(): usize { return changetype<usize>(frame.shadows); }
export function shadowFloats(): i32 { return frame.shadowFloats; }
export function shadowFirstPointer(): usize { return changetype<usize>(frame.shadowFirst); }
export function shadowCountPointer(): usize { return changetype<usize>(frame.shadowCount); }
export function memoryCount(): i32 { return frame.memoryCount; }
export function memoryQuadsPointer(): usize { return changetype<usize>(frame.memoryQuads); }
export function memoryIdsPointer(): usize { return changetype<usize>(frame.memoryIds); }
export function memoryVersionsPointer(): usize { return changetype<usize>(frame.memoryVersions); }
export function memoryMasksPointer(): usize { return changetype<usize>(frame.memoryMasks); }
export function memorySize(): i32 { return MEMORY_SIZE; }

export function chunkBitmapReady(slot: i32, cx: i32, cy: i32): bool {
    const chunks = currentScene().chunks;
    if (chunks === null) return false;
    const chunk = chunks.chunkAt(cx, cy);
    if (chunk === null || chunk.slot !== slot) return false;
    chunk.hasBitmap = true;
    return true;
}

export function buildDebug(): void {
    debug.clear();
    const current = currentScene();
    const entities = current.entities();
    for (let i = 0; i < entities.length; i++) {
        unchecked(entities[i]).drawDebug(debug);
    }
    const lighting = current.lighting;
    if (lighting !== null) lighting.drawDebug(debug);
    debug.use(DebugColour.CAMERA).dot(current.camera.pos.x, current.camera.pos.y, CAMERA_DOT);
}

export function debugPointer(): usize { return changetype<usize>(debug.data); }
export function debugCount(): i32 { return debug.count; }
