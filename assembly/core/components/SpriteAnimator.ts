import { Component, ComponentDirectory } from '../Entity';
import { Material } from './Material';
import { SpriteAnimation, SpriteAnimationData } from '../animation/SpriteAnimation';

export class SpriteAnimator extends Component {
    private material: Material;
    private animation: SpriteAnimation;

    constructor(material: Material, data: SpriteAnimationData) {
        super();
        this.material = material;
        this.animation = new SpriteAnimation(data);
    }

    play(): void {
        this.animation.play();
    }

    update(dt: f64): void {
        const texture = this.material.texture;
        if (texture !== null) this.animation.update(dt, texture);
    }

    build(components: ComponentDirectory): void {
        components.spriteAnimator = this;
    }
}
