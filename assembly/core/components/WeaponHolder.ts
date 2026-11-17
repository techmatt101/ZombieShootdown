import { Component, ComponentDirectory } from '../Entity';
import { Gun } from './Gun';
import { Point } from '../../lib/geometry/Point';

export class WeaponHolder extends Component {
    private pos: Point;
    private weapon: Gun;

    constructor(pos: Point, weapon: Gun) {
        super();
        this.pos = pos;
        this.weapon = weapon;
    }

    attack(): void {
        this.weapon.attack();
    }

    update(dt: f64): void {
        const weaponPos = this.weapon.pos;
        weaponPos.copyPoint(this.pos).add(this.weapon.placementOffset);
        weaponPos.rotateAround(this.pos);
    }

    build(components: ComponentDirectory): void {
        components.weaponHolder = this;
    }
}
