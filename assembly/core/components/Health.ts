import { Component, ComponentDirectory } from '../Entity';

export abstract class HealthListener {
    abstract onDeath(health: Health): void;
}

export class Health extends Component {
    value: f64;
    isDead: bool = false;
    private listeners: HealthListener[] = [];

    constructor(value: f64 = 100) {
        super();
        this.value = value;
    }

    on(listener: HealthListener): void {
        this.listeners.push(listener);
    }

    off(listener: HealthListener): void {
        const index = this.listeners.indexOf(listener);
        if (index >= 0) this.listeners.splice(index, 1);
    }

    set(value: f64): void {
        this.value = value;
        this.isDead = false;
    }

    take(amount: f64): void {
        this.value -= amount;
        if (this.value <= 0 && !this.isDead) {
            this.isDead = true;
            const listeners = this.listeners;
            for (let i = 0; i < listeners.length; i++) {
                unchecked(listeners[i]).onDeath(this);
            }
        }
    }

    build(components: ComponentDirectory): void {
        components.health = this;
    }
}
