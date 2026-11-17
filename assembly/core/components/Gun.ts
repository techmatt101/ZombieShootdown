import { Component, ComponentDirectory, Entity } from '../Entity';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Pool } from '../../lib/Pool';

const COOLDOWN: f64 = 1.5;
const PLACEMENT_AHEAD: f64 = 32;

export abstract class WeaponListener {
    abstract onFired(gun: Gun): void;
}

export class Gun extends Component {
    pos: Point;
    placementOffset: Vector = new Vector(PLACEMENT_AHEAD, 0);
    private bulletPool: Pool<Entity>;
    private activeCooldown: f64 = 0;
    private listeners: WeaponListener[] = [];

    constructor(pos: Point, bulletPool: Pool<Entity>) {
        super();
        this.pos = pos;
        this.bulletPool = bulletPool;
    }

    on(listener: WeaponListener): void {
        this.listeners.push(listener);
    }

    attack(): void {
        if (this.activeCooldown > 0) return;
        const bullet = this.bulletPool.acquire();
        bullet.pos.copyPoint(this.pos);
        const movement = bullet.components.movement;
        if (movement !== null) movement.clearPath();
        this.activeCooldown = COOLDOWN;
        const listeners = this.listeners;
        for (let i = 0; i < listeners.length; i++) {
            unchecked(listeners[i]).onFired(this);
        }
    }

    update(dt: f64): void {
        if (this.activeCooldown > 0) this.activeCooldown -= dt;
    }

    build(components: ComponentDirectory): void {
        components.gun = this;
    }
}
