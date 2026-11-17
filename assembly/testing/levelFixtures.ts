import { Systems } from '../core/systems/System';
import { TopDownLevel } from '../core/level/TopDownLevel';
import { Camera } from '../lib/Camera';
import { ChunkStreamer } from '../world/ChunkStreamer';
import { TileMap } from '../world/TileMap';

export const SCREEN_CENTRE_X: f64 = 600;
export const SCREEN_CENTRE_Y: f64 = 300;

export class LevelFixture {
    tileMap: TileMap;
    camera: Camera;
    systems: Systems;
    level: TopDownLevel;

    constructor(public chunks: ChunkStreamer) {
        const tileMap = new TileMap(chunks);
        const camera = new Camera(SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        const systems = new Systems();
        this.tileMap = tileMap;
        this.camera = camera;
        this.systems = systems;
        this.level = new TopDownLevel(chunks, tileMap, camera, systems);
    }
}

export function levelOn(chunks: ChunkStreamer): LevelFixture {
    return new LevelFixture(chunks);
}
