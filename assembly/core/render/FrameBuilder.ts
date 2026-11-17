import { Entity, isOn } from '../Entity';
import { Light } from '../components/Light';
import { Material } from '../components/Material';
import { MAX_LIGHTS } from '../systems/LightingSystem';
import { chunkTexture, textureHasNormals, textureHeight, textureWidth } from './textures';
import { Scene } from '../../game/Scene';
import { Camera } from '../../lib/Camera';
import { Vector } from '../../lib/geometry/Vector';
import { NO_TEXTURE, Texture } from '../../lib/Texture';
import { casterShadow, FLOATS_PER_CASTER_SHADOW } from '../../lighting/casterShadow';
import { fanFloatCount, fanTriangles } from '../../lighting/fanTriangles';
import { RememberedChunk } from '../../lighting/MapMemory';
import { CHUNK_SIZE } from '../../world/constants';

export enum SpriteKind {
    SCENE,
    SCENE_IN_SIGHT,
    ADDITIVE,
    ADDITIVE_IN_SIGHT,
}

export const FLOATS_PER_SPRITE: i32 = 16;
export const INTS_PER_RUN: i32 = 5;
export const FLOATS_PER_LIGHT: i32 = 20;
export const FLOATS_PER_MEMORY: i32 = 2;
const MAX_SPRITES: i32 = 8192;
const MAX_REMEMBERED: i32 = 192;
const NO_CONE: f32 = -2;
const MIN_POLYGON_FLOATS: i32 = 6;
const FLOATS_PER_FAN_VERTEX: i32 = 2;
const SUBPIXEL_SNAP_MARGIN: f64 = 1;
const HALF_CHUNK: f64 = CHUNK_SIZE / 2;
const INITIAL_VERTEX_FLOATS: i32 = 16384;

export class FrameBuilder {
    sprites: StaticArray<f32> = new StaticArray<f32>(MAX_SPRITES * FLOATS_PER_SPRITE);
    runs: StaticArray<i32> = new StaticArray<i32>(MAX_SPRITES * INTS_PER_RUN);
    spriteCount: i32 = 0;
    runCount: i32 = 0;
    lights: StaticArray<f32> = new StaticArray<f32>(MAX_LIGHTS * FLOATS_PER_LIGHT);
    lightCount: i32 = 0;
    hasGlow: bool = false;
    fans: StaticArray<f32> = new StaticArray<f32>(INITIAL_VERTEX_FLOATS);
    fanFirst: StaticArray<u32> = new StaticArray<u32>(MAX_LIGHTS);
    fanCount: StaticArray<u32> = new StaticArray<u32>(MAX_LIGHTS);
    fanFloats: i32 = 0;
    fanVersion: i32 = 0;
    shadows: StaticArray<f32> = new StaticArray<f32>(INITIAL_VERTEX_FLOATS);
    shadowFirst: StaticArray<u32> = new StaticArray<u32>(MAX_LIGHTS);
    shadowCount: StaticArray<u32> = new StaticArray<u32>(MAX_LIGHTS);
    shadowFloats: i32 = 0;
    memoryQuads: StaticArray<f32> = new StaticArray<f32>(MAX_REMEMBERED * FLOATS_PER_MEMORY);
    memoryIds: StaticArray<i32> = new StaticArray<i32>(MAX_REMEMBERED);
    memoryVersions: StaticArray<i32> = new StaticArray<i32>(MAX_REMEMBERED);
    memoryMasks: StaticArray<usize> = new StaticArray<usize>(MAX_REMEMBERED);
    memoryCount: i32 = 0;
    private fannedLights: Light[] = [];
    private fannedFieldVersion: i32 = -1;
    private remembered: RememberedChunk[] = [];
    private chunkCentre: Vector = new Vector();

    build(scene: Scene): void {
        this.queueSprites(scene);
        const lighting = scene.lighting;
        if (lighting !== null) {
            this.writeLights(lighting.lights);
            this.writeFans(lighting.lights, lighting.version);
            this.writeShadows(lighting.lights, scene.entities());
            this.writeRemembered(scene);
        } else {
            this.lightCount = 0;
            this.hasGlow = false;
            this.memoryCount = 0;
        }
    }

    private queueSprites(scene: Scene): void {
        this.spriteCount = 0;
        this.runCount = 0;
        const camera = scene.camera;
        this.queueChunks(scene, camera);
        const entities = scene.renderSystem.entities;
        for (let i = 0; i < entities.length; i++) {
            const entity = unchecked(entities[i]);
            if (isOn(entity, entity.components.material) && camera.isInCurrentView(entity.pos, drawRadius(entity))) {
                this.queueEntity(entity, entity.components.material!);
            }
        }
        for (let i = 0; i < entities.length; i++) {
            const entity = unchecked(entities[i]);
            const material = entity.components.material!;
            const texture = material.texture;
            if (texture === null || texture.emissive === NO_TEXTURE) continue;
            if (!isOn(entity, material) || !camera.isInCurrentView(entity.pos, drawRadius(entity))) continue;
            const kind = material.isHiddenOutOfSight ? SpriteKind.ADDITIVE_IN_SIGHT : SpriteKind.ADDITIVE;
            this.placeTexture(entity, texture, texture.emissive, kind);
            this.tint(1, 1, 1, material.opacity);
        }
    }

    private queueChunks(scene: Scene, camera: Camera): void {
        const streamer = scene.chunks;
        if (streamer === null) return;
        const chunks = streamer.loaded();
        for (let i = 0; i < chunks.length; i++) {
            const chunk = unchecked(chunks[i]);
            if (!chunk.hasBitmap) continue;
            this.chunkCentre.set(chunk.left + HALF_CHUNK, chunk.top + HALF_CHUNK);
            if (!camera.isInCurrentView(this.chunkCentre, HALF_CHUNK)) continue;
            const textureId = chunkTexture(chunk.slot);
            this.place(textureId, SpriteKind.SCENE, chunk.left, chunk.top, 0, 0, 0, CHUNK_SIZE, CHUNK_SIZE);
            if (unchecked(textureHasNormals[textureId])) this.withNormals();
        }
    }

    private queueEntity(entity: Entity, material: Material): void {
        const texture = material.texture;
        const kind = material.isAdditive ? SpriteKind.ADDITIVE : material.isHiddenOutOfSight ? SpriteKind.SCENE_IN_SIGHT : SpriteKind.SCENE;
        const geometry = entity.geometry;
        if (texture === null) {
            this.place(NO_TEXTURE, kind, entity.pos.x, entity.pos.y, entity.pos.direction, -geometry.width / 2, -geometry.height / 2, geometry.width, geometry.height);
            this.tint(0, 0, 0, material.opacity);
            return;
        }
        this.placeTexture(entity, texture, texture.id, kind);
        this.tint(1, 1, 1, material.opacity);
        if (unchecked(textureHasNormals[texture.id])) this.withNormals();
    }

    private placeTexture(entity: Entity, texture: Texture, textureId: i32, kind: SpriteKind): void {
        const geometry = entity.geometry;
        this.place(textureId, kind, entity.pos.x, entity.pos.y, entity.pos.direction,
            texture.pos.x - geometry.width / 2, texture.pos.y - geometry.height / 2, texture.width, texture.height);
        if (texture.isWholeImage) return;
        const sheetWidth = unchecked(textureWidth[texture.id]), sheetHeight = unchecked(textureHeight[texture.id]);
        if (sheetWidth === 0 || sheetHeight === 0) return;
        const source = texture.sourcePos;
        this.crop(source.x / sheetWidth, source.y / sheetHeight, (source.x + texture.sourceWidth) / sheetWidth, (source.y + texture.sourceHeight) / sheetHeight);
    }

    private place(textureId: i32, kind: SpriteKind, x: f64, y: f64, rotation: f64, left: f64, top: f64, width: f64, height: f64): void {
        if (this.spriteCount === MAX_SPRITES) return;
        const sprites = this.sprites;
        const offset = this.spriteCount * FLOATS_PER_SPRITE;
        unchecked(sprites[offset] = <f32>x);
        unchecked(sprites[offset + 1] = <f32>y);
        unchecked(sprites[offset + 2] = <f32>rotation);
        unchecked(sprites[offset + 3] = 0);
        unchecked(sprites[offset + 4] = <f32>left);
        unchecked(sprites[offset + 5] = <f32>top);
        unchecked(sprites[offset + 6] = <f32>width);
        unchecked(sprites[offset + 7] = <f32>height);
        unchecked(sprites[offset + 8] = 0);
        unchecked(sprites[offset + 9] = 0);
        unchecked(sprites[offset + 10] = 1);
        unchecked(sprites[offset + 11] = 1);
        unchecked(sprites[offset + 12] = 1);
        unchecked(sprites[offset + 13] = 1);
        unchecked(sprites[offset + 14] = 1);
        unchecked(sprites[offset + 15] = 1);
        this.extendRun(textureId, kind);
        this.spriteCount++;
    }

    private extendRun(textureId: i32, kind: SpriteKind): void {
        const runs = this.runs;
        if (this.runCount > 0) {
            const last = (this.runCount - 1) * INTS_PER_RUN;
            if (unchecked(runs[last]) === textureId && unchecked(runs[last + 2]) === kind) {
                unchecked(runs[last + 4]++);
                return;
            }
        }
        const offset = this.runCount * INTS_PER_RUN;
        unchecked(runs[offset] = textureId);
        unchecked(runs[offset + 1] = 0);
        unchecked(runs[offset + 2] = kind);
        unchecked(runs[offset + 3] = this.spriteCount);
        unchecked(runs[offset + 4] = 1);
        this.runCount++;
    }

    private crop(u0: f64, v0: f64, u1: f64, v1: f64): void {
        const offset = (this.spriteCount - 1) * FLOATS_PER_SPRITE + 8;
        unchecked(this.sprites[offset] = <f32>u0);
        unchecked(this.sprites[offset + 1] = <f32>v0);
        unchecked(this.sprites[offset + 2] = <f32>u1);
        unchecked(this.sprites[offset + 3] = <f32>v1);
    }

    private tint(r: f64, g: f64, b: f64, a: f64): void {
        const offset = (this.spriteCount - 1) * FLOATS_PER_SPRITE + 12;
        unchecked(this.sprites[offset] = <f32>r);
        unchecked(this.sprites[offset + 1] = <f32>g);
        unchecked(this.sprites[offset + 2] = <f32>b);
        unchecked(this.sprites[offset + 3] = <f32>a);
    }

    private withNormals(): void {
        unchecked(this.sprites[(this.spriteCount - 1) * FLOATS_PER_SPRITE + 3] = 1);
        unchecked(this.runs[(this.runCount - 1) * INTS_PER_RUN + 1] = 1);
    }

    private writeLights(lights: Light[]): void {
        this.lightCount = min(lights.length, MAX_LIGHTS);
        this.hasGlow = false;
        const data = this.lights;
        for (let i = 0; i < this.lightCount; i++) {
            const light = unchecked(lights[i]);
            const offset = i * FLOATS_PER_LIGHT;
            unchecked(data[offset] = <f32>light.pos.x);
            unchecked(data[offset + 1] = <f32>light.pos.y);
            unchecked(data[offset + 2] = <f32>light.radius);
            unchecked(data[offset + 3] = <f32>light.intensity);
            unchecked(data[offset + 4] = <f32>light.colour.r);
            unchecked(data[offset + 5] = <f32>light.colour.g);
            unchecked(data[offset + 6] = <f32>light.colour.b);
            unchecked(data[offset + 7] = <f32>light.glow);
            unchecked(data[offset + 8] = <f32>light.glowColour.r);
            unchecked(data[offset + 9] = <f32>light.glowColour.g);
            unchecked(data[offset + 10] = <f32>light.glowColour.b);
            unchecked(data[offset + 11] = light.isSight ? 1 : 0);
            this.writeCone(light, offset + 12);
            unchecked(data[offset + 16] = <f32>light.fade);
            if (light.glow > 0) this.hasGlow = true;
        }
    }

    private writeCone(light: Light, offset: i32): void {
        const data = this.lights;
        const cone = light.cone;
        if (cone === null) {
            unchecked(data[offset] = 1);
            unchecked(data[offset + 1] = 0);
            unchecked(data[offset + 2] = NO_CONE);
            unchecked(data[offset + 3] = NO_CONE);
            return;
        }
        const aim = cone.aim.direction;
        unchecked(data[offset] = <f32>Math.cos(aim));
        unchecked(data[offset + 1] = <f32>Math.sin(aim));
        unchecked(data[offset + 2] = <f32>Math.cos(cone.halfAngle));
        unchecked(data[offset + 3] = <f32>Math.cos(Math.max(cone.halfAngle - cone.softEdge, 0)));
    }

    private fansAreCurrent(lights: Light[], fieldVersion: i32): bool {
        const previous = this.fannedLights;
        if (fieldVersion !== this.fannedFieldVersion || this.lightCount !== previous.length) return false;
        for (let i = 0; i < previous.length; i++) {
            if (unchecked(lights[i]) !== unchecked(previous[i])) return false;
        }
        return true;
    }

    private writeFans(lights: Light[], fieldVersion: i32): void {
        if (this.fansAreCurrent(lights, fieldVersion)) return;
        let floats = 0;
        for (let i = 0; i < this.lightCount; i++) {
            const polygonFloats = unchecked(lights[i]).litArea.polygon.floats;
            if (polygonFloats >= MIN_POLYGON_FLOATS) floats += fanFloatCount(polygonFloats);
        }
        if (floats > this.fans.length) {
            this.fans = new StaticArray<f32>(max(floats, this.fans.length * 2));
        }
        const fannedLights = this.fannedLights;
        fannedLights.length = 0;
        let offset = 0;
        for (let i = 0; i < this.lightCount; i++) {
            const light = unchecked(lights[i]);
            const area = light.litArea;
            const firstVertex = offset / FLOATS_PER_FAN_VERTEX;
            if (area.polygon.floats >= MIN_POLYGON_FLOATS) {
                offset = fanTriangles(<f32>area.x, <f32>area.y, area.polygon.points, area.polygon.floats, this.fans, offset);
            }
            unchecked(this.fanFirst[i] = <u32>firstVertex);
            unchecked(this.fanCount[i] = <u32>(offset / FLOATS_PER_FAN_VERTEX - firstVertex));
            fannedLights.push(light);
        }
        this.fanFloats = offset;
        this.fannedFieldVersion = fieldVersion;
        this.fanVersion++;
    }

    private writeShadows(lights: Light[], entities: Entity[]): void {
        let casterCount = 0;
        for (let i = 0; i < entities.length; i++) {
            const entity = unchecked(entities[i]);
            if (isOn(entity, entity.components.shadowCaster)) casterCount++;
        }
        const mostFloats = this.lightCount * casterCount * FLOATS_PER_CASTER_SHADOW;
        if (mostFloats > this.shadows.length) {
            this.shadows = new StaticArray<f32>(max(mostFloats, this.shadows.length * 2));
        }
        let offset = 0;
        for (let i = 0; i < this.lightCount; i++) {
            const light = unchecked(lights[i]);
            const firstVertex = offset / FLOATS_PER_FAN_VERTEX;
            if (!light.isSight) {
                for (let j = 0; j < entities.length; j++) {
                    const entity = unchecked(entities[j]);
                    const caster = entity.components.shadowCaster;
                    if (!isOn(entity, caster)) continue;
                    offset = casterShadow(light.pos.x, light.pos.y, light.radius, caster!.pos.x, caster!.pos.y, caster!.radius, this.shadows, offset);
                }
            }
            unchecked(this.shadowFirst[i] = <u32>firstVertex);
            unchecked(this.shadowCount[i] = <u32>(offset / FLOATS_PER_FAN_VERTEX - firstVertex));
        }
        this.shadowFloats = offset;
    }

    private writeRemembered(scene: Scene): void {
        const memory = scene.memory;
        if (memory === null) {
            this.memoryCount = 0;
            return;
        }
        const remembered = memory.rememberedInView(scene.camera, this.remembered);
        this.memoryCount = min(remembered.length, MAX_REMEMBERED);
        for (let i = 0; i < this.memoryCount; i++) {
            const chunk = unchecked(remembered[i]);
            unchecked(this.memoryQuads[i * FLOATS_PER_MEMORY] = <f32>chunk.left);
            unchecked(this.memoryQuads[i * FLOATS_PER_MEMORY + 1] = <f32>chunk.top);
            unchecked(this.memoryIds[i] = chunk.id);
            unchecked(this.memoryVersions[i] = chunk.version);
            unchecked(this.memoryMasks[i] = changetype<usize>(chunk.mask));
        }
    }
}

function drawRadius(entity: Entity): f64 {
    const material = entity.components.material!;
    const texture = material.texture;
    const geometry = entity.geometry;
    const offsetX = texture !== null ? texture.pos.x : 0, offsetY = texture !== null ? texture.pos.y : 0;
    const left = -geometry.width / 2 + offsetX, top = -geometry.height / 2 + offsetY;
    const right = left + (texture !== null ? texture.width : geometry.width);
    const bottom = top + (texture !== null ? texture.height : geometry.height);
    return Math.hypot(Math.max(Math.abs(left), Math.abs(right)), Math.max(Math.abs(top), Math.abs(bottom))) + SUBPIXEL_SNAP_MARGIN;
}
