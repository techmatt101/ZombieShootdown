import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Entity } from 'apparatus/sim/core/Entity';
import { Point } from 'apparatus/sim/geometry/Point';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { Pool } from 'apparatus/sim/util/Pool';
import { Signal } from 'apparatus/sim/util/Signal';
import { copyPoint } from './copyPoint';

const COOLDOWN : number = 1.5;
const PLACEMENT_AHEAD : number = 32;

export class Gun extends Component {
    pos : Point;
    placementOffset : Vector = new Vector(PLACEMENT_AHEAD, 0);
    readonly fired : Signal<Gun> = new Signal<Gun>();
    private bulletPool : Pool<Entity>;
    private activeCooldown : number = 0;

    constructor(pos : Point, bulletPool : Pool<Entity>) {
        super();
        this.pos = pos;
        this.bulletPool = bulletPool;
    }

    attack() : void {
        if (this.activeCooldown > 0) return;
        const bullet = this.bulletPool.acquire();
        copyPoint(bullet.pos, this.pos);
        const movement = bullet.components.movement;
        if (movement !== null) movement.clearPath();
        this.activeCooldown = COOLDOWN;
        this.fired.emit(this);
    }

    update(dt : number) : void {
        if (this.activeCooldown > 0) this.activeCooldown -= dt;
    }

    build(components : ComponentDirectory) : void {
        components.toGameSlot(this);
    }
}
