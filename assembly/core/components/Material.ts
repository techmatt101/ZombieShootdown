import { Component, ComponentDirectory } from '../Entity';
import { Texture } from '../../lib/Texture';

export enum ZIndexLayer {
    BACKGROUND = 0,
    PROP = 5,
    ENEMY = 9,
    FOREGROUND = 10,
    OVERLAY = 99999,
}

export class Material extends Component {
    texture: Texture | null = null;
    zIndex: i32 = ZIndexLayer.FOREGROUND;
    opacity: f64 = 1;
    isAdditive: bool = false;
    isHiddenOutOfSight: bool = false;

    setTexture(texture: Texture): void {
        this.texture = texture;
    }

    build(components: ComponentDirectory): void {
        components.material = this;
    }
}
