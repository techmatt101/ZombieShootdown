import { Component, ComponentDirectory } from '../Entity';

export class Damage extends Component {
    value: f64;
    cooldown: f64;
    private cooldownRemaining: f64 = 0;

    constructor(value: f64 = 10, cooldown: f64 = 0) {
        super();
        this.value = value;
        this.cooldown = cooldown;
    }

    get isReady(): bool {
        return this.cooldownRemaining <= 0;
    }

    dealt(): void {
        this.cooldownRemaining = this.cooldown;
    }

    update(dt: f64): void {
        if (this.cooldownRemaining > 0) {
            this.cooldownRemaining -= dt;
        }
    }

    reset(): void {
        this.cooldownRemaining = 0;
    }

    build(components: ComponentDirectory): void {
        components.damage = this;
    }
}
