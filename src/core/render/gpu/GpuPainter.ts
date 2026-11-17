import type { GpuContext } from './GpuContext';
import { MaskTextures } from './MaskTextures';
import {
    createPipelines, FAN_VERTEX_STRIDE, LIGHT_TARGET_FORMAT, MEMORY_INSTANCE_STRIDE,
    SHADOW_STENCIL_FORMAT, SPRITE_STRIDE, type PipelineSettings, type Pipelines,
} from './pipelines';
import { TextureStore } from './TextureStore';
import { FLOATS_PER_LIGHT, FLOATS_PER_MEMORY_QUAD, FLOATS_PER_SPRITE, INTS_PER_RUN, isAdditiveKind, SpriteKind, type FrameData } from './FrameData';
import type { TextureLookup } from '../../../engine/TextureRegistry';
import type { TextureSource } from '../../../lib/Texture';

export const MAX_LIGHTS = 96;
const CAMERA_FLOATS = 16;
const GLOW_FIELD = 7;
const FLOATS_PER_FAN_VERTEX = 2;
const BYTES_PER_FLOAT = 4;
const INITIAL_BUFFER_BYTES = 16384;
const QUAD_VERTICES = 6;
const FULLSCREEN_TRIANGLE_VERTICES = 3;
const BLUR_DOWNSCALE = 2;
const SOFT_LIGHT_GROUP = 2;
const BLACK : GPUColor = { r: 0, g: 0, b: 0, a: 1 };
const UNLIT : GPUColor = { r: 0, g: 0, b: 0, a: 0 };
const UNSHADOWED = 0;
const NO_FANS_YET = -1;

export interface PainterSettings extends PipelineSettings {
    normalMapStrength : number;
    lightHeight : number;
    nearShadowSoftness : number;
    farShadowSoftness : number;
    softestShadowDistance : number;
}

interface LightTarget {
    light : GPUTexture;
    glow : GPUTexture;
    attachments : GPURenderPassColorAttachment[];
    asSource : GPUBindGroup;
}

interface RenderTargets {
    width : number;
    height : number;
    blurWidth : number;
    blurHeight : number;
    light : LightTarget;
    blurredAcross : LightTarget;
    softLight : LightTarget;
    shadowStencil : GPUTexture;
    shadowStencilAttachment : GPURenderPassDepthStencilAttachment;
}

function shadowMarkOf(lightIndex : number) {
    return lightIndex + 1;
}

export class GpuPainter {
    #gpu : GpuContext;
    #device : GPUDevice;
    #pipelines : Pipelines;
    #textures : TextureStore;
    #masks : MaskTextures;
    #smoothSampler : GPUSampler;
    #settings : PainterSettings;
    #visionTexture : GPUTexture;
    #cameraBuffer : GPUBuffer;
    #lightBuffer : GPUBuffer;
    #sceneBindGroup : GPUBindGroup;
    #instanceBuffer : GPUBuffer;
    #fanBuffer : GPUBuffer;
    #memoryBuffer : GPUBuffer;
    #shadowBuffer : GPUBuffer;
    #targets : RenderTargets | null = null;

    #cameraData = new Float32Array(CAMERA_FLOATS);
    #lightCount = 0;
    #hasGlow = false;
    #fanVersion = NO_FANS_YET;
    #drawCalls = 0;

    constructor(gpu : GpuContext, settings : PainterSettings, vision : TextureSource, memorySize : number) {
        this.#gpu = gpu;
        this.#settings = settings;
        const device = gpu.device;
        this.#device = device;
        this.#pipelines = createPipelines(device, gpu.format, settings);

        const nearestSampler = device.createSampler({ label: 'nearest' });
        const smoothSampler = device.createSampler({ label: 'smooth', magFilter: 'linear', minFilter: 'linear' });
        this.#smoothSampler = smoothSampler;
        this.#textures = new TextureStore(device, this.#pipelines.spriteLayout, nearestSampler);
        this.#masks = new MaskTextures(device, this.#pipelines.textureLayout, smoothSampler, memorySize);

        this.#cameraBuffer = this.#createBuffer('camera', CAMERA_FLOATS * BYTES_PER_FLOAT, GPUBufferUsage.UNIFORM);
        this.#lightBuffer = this.#createBuffer('lights', MAX_LIGHTS * FLOATS_PER_LIGHT * BYTES_PER_FLOAT, GPUBufferUsage.STORAGE);
        this.#instanceBuffer = this.#createBuffer('sprites', INITIAL_BUFFER_BYTES, GPUBufferUsage.VERTEX);
        this.#fanBuffer = this.#createBuffer('light fans', INITIAL_BUFFER_BYTES, GPUBufferUsage.VERTEX);
        this.#memoryBuffer = this.#createBuffer('memory chunks', INITIAL_BUFFER_BYTES, GPUBufferUsage.VERTEX);
        this.#shadowBuffer = this.#createBuffer('shadows', INITIAL_BUFFER_BYTES, GPUBufferUsage.VERTEX);

        this.#visionTexture = this.#uploadVision(vision);
        this.#sceneBindGroup = device.createBindGroup({
            label: 'scene',
            layout: this.#pipelines.sceneLayout,
            entries: [
                { binding: 0, resource: { buffer: this.#cameraBuffer } },
                { binding: 1, resource: { buffer: this.#lightBuffer } },
                { binding: 2, resource: this.#visionTexture.createView() },
                { binding: 3, resource: smoothSampler },
            ],
        });
    }

    release(source : TextureSource) {
        this.#textures.release(source);
    }

    dispose() {
        this.#textures.dispose();
        this.#masks.dispose();
        this.#visionTexture.destroy();
        this.#destroyTargets();
        this.#targets = null;
        this.#cameraBuffer.destroy();
        this.#lightBuffer.destroy();
        this.#instanceBuffer.destroy();
        this.#fanBuffer.destroy();
        this.#memoryBuffer.destroy();
        this.#shadowBuffer.destroy();
        this.#gpu.context.unconfigure();
    }

    paint(frame : FrameData, textures : TextureLookup, isLit : boolean) {
        this.#drawCalls = 0;
        const targets = this.#resizeTargets();
        if (isLit) {
            this.#writeLights(frame);
            this.#writeFans(frame);
            this.#writeShadows(frame);
            this.#writeRemembered(frame);
        } else {
            this.#lightCount = 0;
            this.#hasGlow = false;
        }
        this.#writeCamera(frame, targets);
        this.#writeSprites(frame);

        const encoder = this.#device.createCommandEncoder();
        if (isLit) {
            this.#paintLight(encoder, targets, frame);
            this.#paintBlur(encoder, this.#pipelines.blurAcross, targets.light, targets.blurredAcross);
            this.#paintBlur(encoder, this.#pipelines.blurDown, targets.blurredAcross, targets.softLight);
        }
        this.#paintScene(encoder, targets, frame, textures, isLit);
        this.#device.queue.submit([encoder.finish()]);
        this.#masks.endFrame();
        return this.#drawCalls;
    }

    #paintLight(encoder : GPUCommandEncoder, targets : RenderTargets, frame : FrameData) {
        const pass = encoder.beginRenderPass({
            label: 'light',
            colorAttachments: targets.light.attachments,
            depthStencilAttachment: targets.shadowStencilAttachment,
        });
        pass.setBindGroup(0, this.#sceneBindGroup);

        if (frame.memoryCount > 0) {
            pass.setPipeline(this.#pipelines.memory);
            pass.setVertexBuffer(0, this.#memoryBuffer);
            for (let i = 0; i < frame.memoryCount; i++) {
                const id = frame.i32[frame.memoryIdOffset + i], version = frame.i32[frame.memoryVersionOffset + i];
                pass.setBindGroup(1, this.#masks.bindGroupFor(id, version, frame.u8, frame.u32[frame.memoryMaskOffset + i]));
                this.#draw(pass, QUAD_VERTICES, 1, 0, i);
            }
        }

        let needsBrightnessPipeline = true;
        for (let i = 0; i < this.#lightCount; i++) {
            const shadowVertices = frame.u32[frame.shadowCountOffset + i];
            pass.setStencilReference(shadowMarkOf(i));
            if (shadowVertices > 0) {
                pass.setPipeline(this.#pipelines.shadow);
                pass.setVertexBuffer(0, this.#shadowBuffer);
                this.#draw(pass, shadowVertices, 1, frame.u32[frame.shadowFirstOffset + i], i);
                needsBrightnessPipeline = true;
            }
            if (needsBrightnessPipeline) {
                pass.setPipeline(this.#pipelines.brightness);
                pass.setVertexBuffer(0, this.#fanBuffer);
                needsBrightnessPipeline = false;
            }
            this.#drawFan(pass, frame, i);
        }
        if (this.#hasGlow) {
            this.#paintGlow(pass, frame);
        }
        pass.end();
    }

    #paintBlur(encoder : GPUCommandEncoder, pipeline : GPURenderPipeline, source : LightTarget, target : LightTarget) {
        const pass = encoder.beginRenderPass({
            label: pipeline.label,
            colorAttachments: target.attachments,
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, this.#sceneBindGroup);
        pass.setBindGroup(1, source.asSource);
        this.#draw(pass, FULLSCREEN_TRIANGLE_VERTICES, 1, 0, 0);
        pass.end();
    }

    #paintScene(encoder : GPUCommandEncoder, targets : RenderTargets, frame : FrameData, textures : TextureLookup, isLit : boolean) {
        const pass = encoder.beginRenderPass({
            label: 'scene',
            colorAttachments: [{ view: this.#gpu.context.getCurrentTexture().createView(), loadOp: 'clear', clearValue: BLACK, storeOp: 'store' }],
        });
        pass.setBindGroup(0, this.#sceneBindGroup);
        if (isLit) {
            pass.setBindGroup(SOFT_LIGHT_GROUP, targets.softLight.asSource);
        }

        this.#paintSprites(pass, frame, textures, isLit, false);
        if (isLit) {
            pass.setBindGroup(1, targets.softLight.asSource);
            pass.setPipeline(this.#pipelines.shade);
            this.#draw(pass, FULLSCREEN_TRIANGLE_VERTICES, 1, 0, 0);
            if (this.#hasGlow) {
                pass.setPipeline(this.#pipelines.warmGlow);
                this.#draw(pass, FULLSCREEN_TRIANGLE_VERTICES, 1, 0, 0);
            }
        }
        this.#paintSprites(pass, frame, textures, isLit, true);
        pass.end();
    }

    #paintGlow(pass : GPURenderPassEncoder, frame : FrameData) {
        pass.setPipeline(this.#pipelines.glow);
        pass.setVertexBuffer(0, this.#fanBuffer);
        for (let i = 0; i < this.#lightCount; i++) {
            if (frame.f32[frame.lightOffset + i * FLOATS_PER_LIGHT + GLOW_FIELD] > 0) {
                this.#drawFan(pass, frame, i);
            }
        }
    }

    #paintSprites(pass : GPURenderPassEncoder, frame : FrameData, textures : TextureLookup, isLit : boolean, isAdditivePass : boolean) {
        pass.setVertexBuffer(0, this.#instanceBuffer);
        const runs = frame.i32;
        let current : GPURenderPipeline | null = null;
        for (let i = 0; i < frame.runCount; i++) {
            const run = frame.runOffset + i * INTS_PER_RUN;
            const kind : SpriteKind = runs[run + 2];
            if (isAdditiveKind(kind) !== isAdditivePass) continue;
            const pipeline = this.#spritePipeline(kind, isLit);
            if (pipeline !== current) {
                pass.setPipeline(pipeline);
                current = pipeline;
            }
            const textureId = runs[run];
            const normals = runs[run + 1] === 1 ? textures.normalsOf(textureId) : null;
            pass.setBindGroup(1, this.#textures.bindGroupFor(textures.sourceOf(textureId), normals));
            this.#draw(pass, QUAD_VERTICES, runs[run + 4], 0, runs[run + 3]);
        }
    }

    #spritePipeline(kind : SpriteKind, isLit : boolean) {
        switch (kind) {
            case SpriteKind.ADDITIVE_IN_SIGHT:
                return isLit ? this.#pipelines.spriteAdditiveInSight : this.#pipelines.spriteAdditive;
            case SpriteKind.ADDITIVE:
                return this.#pipelines.spriteAdditive;
            case SpriteKind.SCENE_IN_SIGHT:
                return isLit ? this.#pipelines.spriteInSight : this.#pipelines.sprite;
            default:
                return this.#pipelines.sprite;
        }
    }

    #drawFan(pass : GPURenderPassEncoder, frame : FrameData, lightIndex : number) {
        const vertexCount = frame.u32[frame.fanCountOffset + lightIndex];
        if (vertexCount > 0) {
            this.#draw(pass, vertexCount, 1, frame.u32[frame.fanFirstOffset + lightIndex], lightIndex);
        }
    }

    #draw(pass : GPURenderPassEncoder, vertexCount : number, instanceCount : number, firstVertex : number, firstInstance : number) {
        pass.draw(vertexCount, instanceCount, firstVertex, firstInstance);
        this.#drawCalls++;
    }

    #writeCamera(frame : FrameData, targets : RenderTargets) {
        const data = this.#cameraData;
        data[0] = Math.trunc(frame.viewLeft);
        data[1] = Math.trunc(frame.viewTop);
        data[2] = frame.zoom;
        data[3] = this.#settings.softestShadowDistance;
        data[4] = targets.width;
        data[5] = targets.height;
        data[6] = targets.blurWidth;
        data[7] = targets.blurHeight;
        data[8] = frame.focusX;
        data[9] = frame.focusY;
        data[10] = this.#settings.nearShadowSoftness * frame.zoom;
        data[11] = this.#settings.farShadowSoftness * frame.zoom;
        data[12] = this.#lightCount;
        data[13] = this.#settings.normalMapStrength;
        data[14] = this.#settings.lightHeight;
        this.#device.queue.writeBuffer(this.#cameraBuffer, 0, data);
    }

    #writeSprites(frame : FrameData) {
        const floats = frame.spriteCount * FLOATS_PER_SPRITE;
        if (floats === 0) return;
        this.#instanceBuffer = this.#bufferFitting(this.#instanceBuffer, frame.spriteCount * SPRITE_STRIDE);
        this.#device.queue.writeBuffer(this.#instanceBuffer, 0, frame.f32, frame.spriteOffset, floats);
    }

    #writeLights(frame : FrameData) {
        const count = Math.min(frame.lightCount, MAX_LIGHTS);
        this.#lightCount = count;
        this.#hasGlow = frame.hasGlow;
        if (count > 0) {
            this.#device.queue.writeBuffer(this.#lightBuffer, 0, frame.f32, frame.lightOffset, count * FLOATS_PER_LIGHT);
        }
    }

    #writeFans(frame : FrameData) {
        if (frame.fanVersion === this.#fanVersion) return;
        this.#fanVersion = frame.fanVersion;
        if (frame.fanFloats === 0) return;
        this.#fanBuffer = this.#bufferFitting(this.#fanBuffer, (frame.fanFloats / FLOATS_PER_FAN_VERTEX) * FAN_VERTEX_STRIDE);
        this.#device.queue.writeBuffer(this.#fanBuffer, 0, frame.f32, frame.fanOffset, frame.fanFloats);
    }

    #writeShadows(frame : FrameData) {
        if (frame.shadowFloats === 0) return;
        this.#shadowBuffer = this.#bufferFitting(this.#shadowBuffer, (frame.shadowFloats / FLOATS_PER_FAN_VERTEX) * FAN_VERTEX_STRIDE);
        this.#device.queue.writeBuffer(this.#shadowBuffer, 0, frame.f32, frame.shadowOffset, frame.shadowFloats);
    }

    #writeRemembered(frame : FrameData) {
        const floats = frame.memoryCount * FLOATS_PER_MEMORY_QUAD;
        if (floats === 0) return;
        this.#memoryBuffer = this.#bufferFitting(this.#memoryBuffer, frame.memoryCount * MEMORY_INSTANCE_STRIDE);
        this.#device.queue.writeBuffer(this.#memoryBuffer, 0, frame.f32, frame.memoryQuadOffset, floats);
    }

    #resizeTargets() : RenderTargets {
        const { width, height } = this.#gpu.canvas;
        const current = this.#targets;
        if (current !== null && current.width === width && current.height === height) {
            return current;
        }
        this.#destroyTargets();
        const blurWidth = Math.max(1, Math.ceil(width / BLUR_DOWNSCALE));
        const blurHeight = Math.max(1, Math.ceil(height / BLUR_DOWNSCALE));
        const targets = {
            width,
            height,
            blurWidth,
            blurHeight,
            light: this.#createLightTarget('light', width, height),
            blurredAcross: this.#createLightTarget('shadow blur', blurWidth, blurHeight),
            softLight: this.#createLightTarget('soft light', blurWidth, blurHeight),
            ...this.#createShadowStencil(width, height),
        };
        this.#targets = targets;
        return targets;
    }

    #createLightTarget(label : string, width : number, height : number) : LightTarget {
        const light = this.#createLightTexture(label, width, height);
        const glow = this.#createLightTexture(`${label} glow`, width, height);
        const lightView = light.createView(), glowView = glow.createView();
        const asSource = this.#device.createBindGroup({
            label,
            layout: this.#pipelines.lightPairLayout,
            entries: [
                { binding: 0, resource: lightView },
                { binding: 1, resource: glowView },
                { binding: 2, resource: this.#smoothSampler },
            ],
        });
        const attachments : GPURenderPassColorAttachment[] = [
            { view: lightView, loadOp: 'clear', clearValue: UNLIT, storeOp: 'store' },
            { view: glowView, loadOp: 'clear', clearValue: UNLIT, storeOp: 'store' },
        ];
        return { light, glow, attachments, asSource };
    }

    #createShadowStencil(width : number, height : number) {
        const shadowStencil = this.#device.createTexture({
            label: 'shadow stencil',
            size: [width, height],
            format: SHADOW_STENCIL_FORMAT,
            usage: GPUTextureUsage.RENDER_ATTACHMENT,
        });
        const shadowStencilAttachment : GPURenderPassDepthStencilAttachment = {
            view: shadowStencil.createView(),
            stencilLoadOp: 'clear',
            stencilClearValue: UNSHADOWED,
            stencilStoreOp: 'discard',
        };
        return { shadowStencil, shadowStencilAttachment };
    }

    #createLightTexture(label : string, width : number, height : number) {
        return this.#device.createTexture({
            label,
            size: [width, height],
            format: LIGHT_TARGET_FORMAT,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });
    }

    #destroyTargets() {
        const targets = this.#targets;
        if (targets === null) return;
        const lightTargets = [targets.light, targets.blurredAcross, targets.softLight];
        for (let i = 0; i < lightTargets.length; i++) {
            lightTargets[i].light.destroy();
            lightTargets[i].glow.destroy();
        }
        targets.shadowStencil.destroy();
    }

    #uploadVision(vision : TextureSource) {
        const size = [vision.width, vision.height];
        const texture = this.#device.createTexture({
            label: 'vision',
            size,
            format: 'rgba8unorm',
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });
        this.#device.queue.copyExternalImageToTexture({ source: vision }, { texture }, size);
        return texture;
    }

    #createBuffer(label : string, size : number, usage : number) {
        return this.#device.createBuffer({ label, size, usage: usage | GPUBufferUsage.COPY_DST });
    }

    #bufferFitting(buffer : GPUBuffer, bytes : number) {
        if (bytes <= buffer.size) return buffer;
        const label = buffer.label;
        const usage = buffer.usage;
        buffer.destroy();
        return this.#device.createBuffer({ label, size: Math.max(bytes, buffer.size * 2), usage });
    }
}
