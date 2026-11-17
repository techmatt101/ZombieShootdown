import { Entity } from '../core/Entity';
import { RenderSystem } from '../core/systems/RenderSystem';
import { Camera } from '../lib/Camera';
import { InputState } from '../lib/InputState';
import { LightField } from '../lighting/LightField';
import { MapMemory } from '../lighting/MapMemory';
import { ChunkStreamer } from '../world/ChunkStreamer';
import { EngineEvents } from './EngineEvents';

export abstract class Scene {
    input: InputState = new InputState();
    events: EngineEvents = new EngineEvents();
    renderSystem: RenderSystem = new RenderSystem();
    camera: Camera;
    chunks: ChunkStreamer | null = null;
    lighting: LightField | null = null;
    memory: MapMemory | null = null;

    constructor(screenCentreX: f64, screenCentreY: f64) {
        this.camera = new Camera(screenCentreX, screenCentreY);
    }

    abstract update(dt: f64): void;
    abstract entities(): Entity[];
}
