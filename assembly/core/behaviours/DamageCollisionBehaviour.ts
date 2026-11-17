import { Behaviour } from './Behaviour';
import { Damage } from '../components/Damage';
import { Health } from '../components/Health';

export class DamageCollisionBehaviour extends Behaviour<f64> {
    private damage: Damage | null = null;
    private health: Health | null = null;

    inflictDamage(damage: Damage): DamageCollisionBehaviour {
        this.damage = damage;
        this.dominant = true;
        return this;
    }

    acceptDamage(health: Health): DamageCollisionBehaviour {
        this.health = health;
        this.passive = true;
        return this;
    }

    action(opposing: Behaviour<f64>): void {
        const damage = this.damage;
        if (damage !== null && damage.isReady) {
            opposing.reaction(damage.value);
            damage.dealt();
        }
    }

    reaction(amount: f64): void {
        const health = this.health;
        if (health !== null) health.take(amount);
    }
}
