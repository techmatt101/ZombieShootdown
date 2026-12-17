import { AimSource } from 'apparatus/contract/input/AimSource';
import { DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import { ZsMode } from '../../contract/game/ZsMode';
import { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import { ZsChunkEventsOut } from '../../contract/world/ZsChunkEventsOut';
import { ZsFrameBuilder } from '../frame/ZsFrameBuilder';
import { ZsGame } from '../ZsGame';

class ZsEntry {
    game : ZsGame | null = null;
    frame : ZsFrameBuilder = new ZsFrameBuilder();
    readonly input : ZsInputFrame = new ZsInputFrame();
    readonly chunkEvents : ZsChunkEventsOut = new ZsChunkEventsOut();
    readonly debug : DebugShapeList = new DebugShapeList();

    theGame() : ZsGame {
        const game = this.game;
        if (game === null) throw new Error('No game has been started');
        return game;
    }
}

const entry : ZsEntry = new ZsEntry();

export function init(seed : i32, mode : i32, screenCentreX : f64, screenCentreY : f64) : void {
    entry.game = new ZsGame(seed, mode as ZsMode, screenCentreX, screenCentreY);
    entry.frame = new ZsFrameBuilder();
    entry.input.releaseAll();
}

export function setStick(x : f64, y : f64) : void {
    entry.input.stickX = x;
    entry.input.stickY = y;
}

export function setAim(x : f64, y : f64, source : i32) : void {
    entry.input.aimX = x;
    entry.input.aimY = y;
    entry.input.aimSource = source as AimSource;
}

export function setHeld(action : i32, isDown : i32) : void {
    entry.input.hold(action, isDown !== 0);
}

export function step(dt : f64) : void {
    const game = entry.theGame();
    game.takeInput(entry.input);
    game.update(dt);
}

export function zoomBy(amount : f64) : void {
    entry.theGame().camera.zoomBy(amount);
}

export function buildFrame() : void {
    entry.frame.build(entry.theGame());
}

export function buildDebug() : void {
    entry.theGame().drawDebug(entry.debug);
}

export function debugNumbers() : Float64Array {
    return entry.debug.numbers;
}

export function debugCount() : i32 {
    return entry.debug.count;
}

export function entityAt(x : f64, y : f64) : i32 {
    return entry.theGame().entityAt(x, y);
}

export function entityKind(id : i32) : i32 {
    return entry.theGame().entityKind(id);
}

export function setNoClip(isOn : i32) : void {
    entry.theGame().setNoClip(isOn !== 0);
}

export function movePlayerTo(x : f64, y : f64) : void {
    entry.theGame().movePlayerTo(x, y);
}

export function takeControl(id : i32) : void {
    entry.theGame().takeControl(id);
}

export function spriteNumbers() : Float32Array {
    return entry.frame.sprites.record.numbers;
}

export function spriteCount() : i32 {
    return entry.frame.sprites.record.count;
}

export function floorCells() : Int32Array {
    return entry.frame.floors.cells;
}

export function floorCount() : i32 {
    return entry.frame.floors.count;
}

export function hudNumbers() : Float64Array {
    return entry.frame.hud.numbers;
}

export function lightF32() : Float32Array {
    return entry.frame.light.f32;
}

export function lightU32() : Uint32Array {
    return entry.frame.light.u32;
}

export function lightCount() : i32 {
    return entry.frame.light.lightCount;
}

export function lightHasGlow() : i32 {
    return entry.frame.light.hasGlow ? 1 : 0;
}

export function fanFloats() : i32 {
    return entry.frame.light.fanFloats;
}

export function fanVersion() : i32 {
    return entry.frame.light.fanVersion;
}

export function shadowOffset() : i32 {
    return entry.frame.light.shadowOffset;
}

export function shadowFloats() : i32 {
    return entry.frame.light.shadowFloats;
}

export function memoryCount() : i32 {
    return entry.frame.light.memoryCount;
}

export function memorySize() : i32 {
    return entry.frame.light.memorySize;
}

export function memoryMask(index : i32) : Uint8Array {
    return entry.frame.light.memoryMasks[index];
}

export function lightViewLeft() : f64 {
    return entry.frame.light.viewLeft;
}

export function lightViewTop() : f64 {
    return entry.frame.light.viewTop;
}

export function lightZoom() : f64 {
    return entry.frame.light.zoom;
}

export function lightFocusX() : f64 {
    return entry.frame.light.focusX;
}

export function lightFocusY() : f64 {
    return entry.frame.light.focusY;
}

export function eventNumbers() : Float64Array {
    return entry.theGame().events.numbers;
}

export function eventCount() : i32 {
    return entry.theGame().events.count;
}

export function clearEvents() : void {
    entry.theGame().events.clear();
}

export function takeChunkEvents() : i32 {
    return entry.chunkEvents.take(entry.theGame().chunks.events);
}

export function chunkEventNumbers() : Float64Array {
    return entry.chunkEvents.numbers;
}
