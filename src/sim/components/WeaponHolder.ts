import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Point } from 'apparatus/sim/geometry/Point';
import { Gun } from './Gun';
import { copyPoint } from './copyPoint';

export class WeaponHolder extends Component {
    private pos : Point;
    private weapon : Gun;

    constructor(pos : Point, weapon : Gun) {
        super();
        this.pos = pos;
        this.weapon = weapon;
    }

    attack() : void {
        this.weapon.attack();
    }

    update(dt : number) : void {
        const weaponPos = this.weapon.pos;
        copyPoint(weaponPos, this.pos);
        weaponPos.add(this.weapon.placementOffset);
        weaponPos.rotate(this.pos);
    }

    build(components : ComponentDirectory) : void {
        components.toGameSlot(this);
    }
}
