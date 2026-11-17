import { Entity } from '../Entity';
import { Level } from './Level';
import { Systems } from '../systems/System';
import { Camera } from '../../lib/Camera';
import { ChunkStreamer } from '../../world/ChunkStreamer';
import { TileMap } from '../../world/TileMap';

export class TopDownLevel extends Level {
    chunks: ChunkStreamer;
    tileMap: TileMap;
    camera: Camera;

    constructor(chunks: ChunkStreamer, tileMap: TileMap, camera: Camera, systems: Systems) {
        super(systems);
        this.chunks = chunks;
        this.tileMap = tileMap;
        this.camera = camera;
    }

    setObjectToFollow(entity: Entity): void {
        this.camera.setTarget(entity.pos);
    }
}
