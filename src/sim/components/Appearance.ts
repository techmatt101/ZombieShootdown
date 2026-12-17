import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';

export class Appearance extends Component {
    width : number;
    height : number;
    isAdditive : boolean = false;
    isHiddenOutOfSight : boolean = false;
    glowTexture : i32 = -1;

    constructor(width : number, height : number) {
        super();
        this.width = width;
        this.height = height;
    }

    additive() : Appearance {
        this.isAdditive = true;
        return this;
    }

    hiddenOutOfSight() : Appearance {
        this.isHiddenOutOfSight = true;
        return this;
    }

    glowingWith(texture : i32) : Appearance {
        this.glowTexture = texture;
        return this;
    }

    get hasGlow() : boolean {
        return this.glowTexture >= 0;
    }

    build(components : ComponentDirectory) : void {
        components.toGameSlot(this);
    }
}
