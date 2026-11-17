import { CHUNK_SIZE } from '../world/constants';
import { MAX_CHUNKS, loadedChunkCount, loadedSlots, slotCx, slotCy } from '../world/chunks';
import { SHADOW, SPRITE, entityBound, facing, height, isOn, posX, posY, width } from '../entities/store';
import {
    NO_TEXTURE, Z_LAYERS, anchorX, anchorY, coneHalfAngle, coneSoftEdge, colourB, colourG, colourR, cropHeight, cropWidth, cropX, cropY, drawHeight,
    drawLeft, drawTop, drawWidth, emissive, fade, glow, glowB, glowG, glowR, hasCone, intensity, isAdditive, isHiddenOutOfSight, isSight, lightRadius,
    lightSlot, opacity, shadowRadius, texture, zIndex,
} from '../entities/components';
import { camera, isInCurrentView } from '../game/camera';
import { frameLights, lightAim, lightCount } from '../systems/lights';
import { lightFieldVersion, polygonFloatCounts, polygons } from '../lighting/lightField';
import { fanFloatCount, fanTriangles } from '../lighting/fanTriangles';
import { FLOATS_PER_CASTER_SHADOW, casterShadow } from '../lighting/casterShadow';
import { collectRememberedInView, inViewSlots, memoryOf } from '../lighting/mapMemory';
import { chunkTexture, textureHasNormals, textureHeight, textureWidth } from './textures';

export const SCENE: i32 = 0;
export const SCENE_IN_SIGHT: i32 = 1;
export const ADDITIVE: i32 = 2;
export const ADDITIVE_IN_SIGHT: i32 = 3;

export const FLOATS_PER_SPRITE: i32 = 16;
export const INTS_PER_RUN: i32 = 5;
export const FLOATS_PER_LIGHT: i32 = 20;
export const FLOATS_PER_MEMORY: i32 = 2;
const MAX_SPRITES: i32 = 8192;
const MAX_RUNS: i32 = 8192;
const MAX_LIGHTS: i32 = 96;
const CONE_SOFT_EDGE: f64 = 0.15;
const NO_CONE: f32 = -2;
const MIN_POLYGON_FLOATS: i32 = 6;
const FLOATS_PER_FAN_VERTEX: i32 = 2;
const SUBPIXEL_SNAP_MARGIN: f64 = 1;
const HALF_CHUNK: f64 = CHUNK_SIZE / 2;
const INITIAL_VERTEX_FLOATS: i32 = 16384;

export const sprites = new StaticArray<f32>(MAX_SPRITES * FLOATS_PER_SPRITE);
export const runs = new StaticArray<i32>(MAX_RUNS * INTS_PER_RUN);
let spriteCount: i32 = 0;
let runCount: i32 = 0;

export const lights = new StaticArray<f32>(MAX_LIGHTS * FLOATS_PER_LIGHT);
let litCount: i32 = 0;
let anyGlow: bool = false;

export let fans = new StaticArray<f32>(INITIAL_VERTEX_FLOATS);
export const fanFirst = new StaticArray<u32>(MAX_LIGHTS);
export const fanCount = new StaticArray<u32>(MAX_LIGHTS);
let fanFloats: i32 = 0;
let fanVersion: i32 = 0;
let fannedFieldVersion: i32 = -1;
const fannedLights = new StaticArray<i32>(MAX_LIGHTS);
let fannedCount: i32 = -1;

export let shadows = new StaticArray<f32>(INITIAL_VERTEX_FLOATS);
export const shadowFirst = new StaticArray<u32>(MAX_LIGHTS);
export const shadowCount = new StaticArray<u32>(MAX_LIGHTS);
let shadowFloats: i32 = 0;
const casters = new StaticArray<i32>(4096);
let casterCount: i32 = 0;

export const memoryQuads = new StaticArray<f32>(MAX_CHUNKS * FLOATS_PER_MEMORY);
export const memoryIds = new StaticArray<i32>(MAX_CHUNKS);
export const memoryVersions = new StaticArray<i32>(MAX_CHUNKS);
export const memoryMasks = new StaticArray<usize>(MAX_CHUNKS);
let memoryCount: i32 = 0;

const chunkBitmapCx = new StaticArray<i32>(MAX_CHUNKS);
const chunkBitmapCy = new StaticArray<i32>(MAX_CHUNKS);
const chunkBitmapReady = new StaticArray<bool>(MAX_CHUNKS);

export function spritesQueued(): i32 { return spriteCount; }
export function runsQueued(): i32 { return runCount; }
export function lightsQueued(): i32 { return litCount; }
export function lightsGlow(): bool { return anyGlow; }
export function fanFloatsQueued(): i32 { return fanFloats; }
export function fansVersion(): i32 { return fanVersion; }
export function shadowFloatsQueued(): i32 { return shadowFloats; }
export function memoriesQueued(): i32 { return memoryCount; }

export function markChunkBitmapReady(slot: i32, cx: i32, cy: i32): bool {
    if (unchecked(slotCx[slot]) !== cx || unchecked(slotCy[slot]) !== cy) return false;
    unchecked(chunkBitmapCx[slot] = cx);
    unchecked(chunkBitmapCy[slot] = cy);
    unchecked(chunkBitmapReady[slot] = true);
    return true;
}

export function forgetChunkBitmap(slot: i32): void {
    unchecked(chunkBitmapReady[slot] = false);
}

export function clearFrame(): void {
    for (let i = 0; i < MAX_CHUNKS; i++) {
        unchecked(chunkBitmapReady[i] = false);
    }
    fannedFieldVersion = -1;
    fannedCount = -1;
    spriteCount = 0;
    runCount = 0;
    litCount = 0;
}

export function buildFrame(isLit: bool): void {
    queueSprites();
    if (isLit) {
        writeLights();
        writeFans();
        writeShadows();
        writeRemembered();
    } else {
        litCount = 0;
        anyGlow = false;
        memoryCount = 0;
    }
}

function queueSprites(): void {
    spriteCount = 0;
    runCount = 0;
    queueChunks();
    const bound = entityBound();
    for (let layer = 0; layer < Z_LAYERS.length; layer++) {
        const z = unchecked(Z_LAYERS[layer]);
        for (let id = 0; id < bound; id++) {
            if (!isOn(id, SPRITE) || unchecked(zIndex[id]) !== z || !isInCurrentView(unchecked(posX[id]), unchecked(posY[id]), drawRadius(id))) continue;
            queueEntity(id);
        }
    }
    for (let id = 0; id < bound; id++) {
        if (unchecked(emissive[id]) === NO_TEXTURE || !isOn(id, SPRITE)) continue;
        if (!isInCurrentView(unchecked(posX[id]), unchecked(posY[id]), drawRadius(id))) continue;
        const kind = unchecked(isHiddenOutOfSight[id]) ? ADDITIVE_IN_SIGHT : ADDITIVE;
        placeTexture(id, unchecked(emissive[id]), unchecked(texture[id]), kind);
        tint(1, 1, 1, unchecked(opacity[id]));
    }
}

function queueChunks(): void {
    const loaded = loadedChunkCount();
    for (let i = 0; i < loaded; i++) {
        const slot = unchecked(loadedSlots[i]);
        if (!unchecked(chunkBitmapReady[slot])) continue;
        const left = <f64>unchecked(slotCx[slot]) * CHUNK_SIZE, top = <f64>unchecked(slotCy[slot]) * CHUNK_SIZE;
        if (!isInCurrentView(left + HALF_CHUNK, top + HALF_CHUNK, HALF_CHUNK)) continue;
        const textureId = chunkTexture(slot);
        place(textureId, SCENE, left, top, 0, 0, 0, CHUNK_SIZE, CHUNK_SIZE);
        if (unchecked(textureHasNormals[textureId])) withNormals();
    }
}

function drawRadius(id: i32): f64 {
    const left = unchecked(drawLeft[id]), top = unchecked(drawTop[id]);
    const right = left + unchecked(drawWidth[id]), bottom = top + unchecked(drawHeight[id]);
    const farthestX = Math.max(Math.abs(left), Math.abs(right));
    const farthestY = Math.max(Math.abs(top), Math.abs(bottom));
    return Math.hypot(farthestX, farthestY) + SUBPIXEL_SNAP_MARGIN;
}

function spriteKindOf(id: i32): i32 {
    if (unchecked(isAdditive[id])) return ADDITIVE;
    return unchecked(isHiddenOutOfSight[id]) ? SCENE_IN_SIGHT : SCENE;
}

function queueEntity(id: i32): void {
    const textureId = unchecked(texture[id]);
    const kind = spriteKindOf(id);
    if (textureId === NO_TEXTURE) {
        place(NO_TEXTURE, kind, unchecked(posX[id]), unchecked(posY[id]), unchecked(facing[id]),
            -unchecked(width[id]) / 2, -unchecked(height[id]) / 2, unchecked(width[id]), unchecked(height[id]));
        tint(0, 0, 0, unchecked(opacity[id]));
        return;
    }
    placeTexture(id, textureId, textureId, kind);
    tint(1, 1, 1, unchecked(opacity[id]));
    if (unchecked(textureHasNormals[textureId])) withNormals();
}

function placeTexture(id: i32, textureId: i32, sheetId: i32, kind: i32): void {
    place(textureId, kind, unchecked(posX[id]), unchecked(posY[id]), unchecked(facing[id]),
        unchecked(drawLeft[id]), unchecked(drawTop[id]), unchecked(drawWidth[id]), unchecked(drawHeight[id]));
    const cropW = unchecked(cropWidth[id]);
    if (cropW === 0) return;
    const sheetWidth = unchecked(textureWidth[sheetId]), sheetHeight = unchecked(textureHeight[sheetId]);
    if (sheetWidth === 0 || sheetHeight === 0) return;
    const x = unchecked(cropX[id]), y = unchecked(cropY[id]);
    crop(x / sheetWidth, y / sheetHeight, (x + cropW) / sheetWidth, (y + unchecked(cropHeight[id])) / sheetHeight);
}

function place(textureId: i32, kind: i32, x: f64, y: f64, rotation: f64, left: f64, top: f64, w: f64, h: f64): void {
    if (spriteCount === MAX_SPRITES) return;
    const offset = spriteCount * FLOATS_PER_SPRITE;
    unchecked(sprites[offset] = <f32>x);
    unchecked(sprites[offset + 1] = <f32>y);
    unchecked(sprites[offset + 2] = <f32>rotation);
    unchecked(sprites[offset + 3] = 0);
    unchecked(sprites[offset + 4] = <f32>left);
    unchecked(sprites[offset + 5] = <f32>top);
    unchecked(sprites[offset + 6] = <f32>w);
    unchecked(sprites[offset + 7] = <f32>h);
    unchecked(sprites[offset + 8] = 0);
    unchecked(sprites[offset + 9] = 0);
    unchecked(sprites[offset + 10] = 1);
    unchecked(sprites[offset + 11] = 1);
    unchecked(sprites[offset + 12] = 1);
    unchecked(sprites[offset + 13] = 1);
    unchecked(sprites[offset + 14] = 1);
    unchecked(sprites[offset + 15] = 1);
    extendRun(textureId, kind);
    spriteCount++;
}

function extendRun(textureId: i32, kind: i32): void {
    if (runCount > 0) {
        const last = (runCount - 1) * INTS_PER_RUN;
        if (unchecked(runs[last]) === textureId && unchecked(runs[last + 2]) === kind) {
            unchecked(runs[last + 4]++);
            return;
        }
    }
    const offset = runCount * INTS_PER_RUN;
    unchecked(runs[offset] = textureId);
    unchecked(runs[offset + 1] = 0);
    unchecked(runs[offset + 2] = kind);
    unchecked(runs[offset + 3] = spriteCount);
    unchecked(runs[offset + 4] = 1);
    runCount++;
}

function crop(u0: f64, v0: f64, u1: f64, v1: f64): void {
    const offset = (spriteCount - 1) * FLOATS_PER_SPRITE + 8;
    unchecked(sprites[offset] = <f32>u0);
    unchecked(sprites[offset + 1] = <f32>v0);
    unchecked(sprites[offset + 2] = <f32>u1);
    unchecked(sprites[offset + 3] = <f32>v1);
}

function tint(r: f64, g: f64, b: f64, a: f64): void {
    const offset = (spriteCount - 1) * FLOATS_PER_SPRITE + 12;
    unchecked(sprites[offset] = <f32>r);
    unchecked(sprites[offset + 1] = <f32>g);
    unchecked(sprites[offset + 2] = <f32>b);
    unchecked(sprites[offset + 3] = <f32>a);
}

function withNormals(): void {
    unchecked(sprites[(spriteCount - 1) * FLOATS_PER_SPRITE + 3] = 1);
    unchecked(runs[(runCount - 1) * INTS_PER_RUN + 1] = 1);
}

function writeLights(): void {
    litCount = min(lightCount(), MAX_LIGHTS);
    anyGlow = false;
    for (let i = 0; i < litCount; i++) {
        const id = unchecked(frameLights[i]);
        const offset = i * FLOATS_PER_LIGHT;
        unchecked(lights[offset] = <f32>anchorX(id));
        unchecked(lights[offset + 1] = <f32>anchorY(id));
        unchecked(lights[offset + 2] = <f32>lightRadius[id]);
        unchecked(lights[offset + 3] = <f32>intensity[id]);
        unchecked(lights[offset + 4] = <f32>colourR[id]);
        unchecked(lights[offset + 5] = <f32>colourG[id]);
        unchecked(lights[offset + 6] = <f32>colourB[id]);
        unchecked(lights[offset + 7] = <f32>glow[id]);
        unchecked(lights[offset + 8] = <f32>glowR[id]);
        unchecked(lights[offset + 9] = <f32>glowG[id]);
        unchecked(lights[offset + 10] = <f32>glowB[id]);
        unchecked(lights[offset + 11] = isSight[id] ? 1 : 0);
        writeCone(id, offset + 12);
        unchecked(lights[offset + 16] = <f32>fade[id]);
        if (unchecked(glow[id]) > 0) anyGlow = true;
    }
}

function writeCone(id: i32, offset: i32): void {
    if (!unchecked(hasCone[id])) {
        unchecked(lights[offset] = 1);
        unchecked(lights[offset + 1] = 0);
        unchecked(lights[offset + 2] = NO_CONE);
        unchecked(lights[offset + 3] = NO_CONE);
        return;
    }
    const aim = lightAim(id), halfAngle = unchecked(coneHalfAngle[id]);
    const softEdge = unchecked(coneSoftEdge[id]) > 0 ? unchecked(coneSoftEdge[id]) : CONE_SOFT_EDGE;
    unchecked(lights[offset] = <f32>Math.cos(aim));
    unchecked(lights[offset + 1] = <f32>Math.sin(aim));
    unchecked(lights[offset + 2] = <f32>Math.cos(halfAngle));
    unchecked(lights[offset + 3] = <f32>Math.cos(Math.max(halfAngle - softEdge, 0)));
}

function fansAreCurrent(): bool {
    if (lightFieldVersion() !== fannedFieldVersion || litCount !== fannedCount) return false;
    for (let i = 0; i < litCount; i++) {
        if (unchecked(frameLights[i]) !== unchecked(fannedLights[i])) return false;
    }
    return true;
}

function writeFans(): void {
    if (fansAreCurrent()) return;
    let floats = 0;
    for (let i = 0; i < litCount; i++) {
        const polygonFloats = unchecked(polygonFloatCounts[lightSlot[frameLights[i]]]);
        if (polygonFloats >= MIN_POLYGON_FLOATS) floats += fanFloatCount(polygonFloats);
    }
    if (floats > fans.length) {
        fans = new StaticArray<f32>(max(floats, fans.length * 2));
    }
    let offset = 0;
    for (let i = 0; i < litCount; i++) {
        const id = unchecked(frameLights[i]);
        const slot = unchecked(lightSlot[id]);
        const polygonFloats = unchecked(polygonFloatCounts[slot]);
        const firstVertex = offset / FLOATS_PER_FAN_VERTEX;
        if (polygonFloats >= MIN_POLYGON_FLOATS) {
            offset = fanTriangles(<f32>anchorX(id), <f32>anchorY(id), unchecked(polygons[slot]), polygonFloats, fans, offset);
        }
        unchecked(fanFirst[i] = <u32>firstVertex);
        unchecked(fanCount[i] = <u32>(offset / FLOATS_PER_FAN_VERTEX - firstVertex));
        unchecked(fannedLights[i] = id);
    }
    fanFloats = offset;
    fannedCount = litCount;
    fannedFieldVersion = lightFieldVersion();
    fanVersion++;
}

function gatherCasters(): void {
    casterCount = 0;
    const bound = entityBound();
    for (let id = 0; id < bound && casterCount < casters.length; id++) {
        if (isOn(id, SHADOW)) unchecked(casters[casterCount++] = id);
    }
}

function writeShadows(): void {
    gatherCasters();
    const mostFloats = litCount * casterCount * FLOATS_PER_CASTER_SHADOW;
    if (mostFloats > shadows.length) {
        shadows = new StaticArray<f32>(max(mostFloats, shadows.length * 2));
    }
    let offset = 0;
    for (let i = 0; i < litCount; i++) {
        const id = unchecked(frameLights[i]);
        const firstVertex = offset / FLOATS_PER_FAN_VERTEX;
        if (!unchecked(isSight[id])) {
            const lightX = anchorX(id), lightY = anchorY(id), radius = unchecked(lightRadius[id]);
            for (let j = 0; j < casterCount; j++) {
                const caster = unchecked(casters[j]);
                offset = casterShadow(lightX, lightY, radius, unchecked(posX[caster]), unchecked(posY[caster]), unchecked(shadowRadius[caster]), shadows, offset);
            }
        }
        unchecked(shadowFirst[i] = <u32>firstVertex);
        unchecked(shadowCount[i] = <u32>(offset / FLOATS_PER_FAN_VERTEX - firstVertex));
    }
    shadowFloats = offset;
}

function writeRemembered(): void {
    memoryCount = collectRememberedInView(camera.x, camera.y, camera.halfViewWidth, camera.halfViewHeight);
    for (let i = 0; i < memoryCount; i++) {
        const slot = unchecked(inViewSlots[i]);
        const memory = memoryOf(slot)!;
        unchecked(memoryQuads[i * FLOATS_PER_MEMORY] = <f32>(<f64>slotCx[slot] * CHUNK_SIZE));
        unchecked(memoryQuads[i * FLOATS_PER_MEMORY + 1] = <f32>(<f64>slotCy[slot] * CHUNK_SIZE));
        unchecked(memoryIds[i] = memory.id);
        unchecked(memoryVersions[i] = memory.version);
        unchecked(memoryMasks[i] = changetype<usize>(memory.mask));
    }
}
