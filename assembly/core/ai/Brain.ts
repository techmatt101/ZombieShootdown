import { TileMap } from '../../world/TileMap';
import { DebugShapes } from '../render/DebugShapes';

export abstract class Brain {
    abstract think(tileMap: TileMap): void;
    abstract update(dt: f64): void;
    abstract reset(): void;

    drawDebug(debug: DebugShapes): void {}
}
