import { DAMAGE, HEALTH, entityBound, isOn } from '../entities/store';
import { damageCooldown, damageRemaining, damageValue, deals, health, hurtBy, isDead } from '../entities/components';

let onDeath: (id: i32) => void = ignoreDeath;

function ignoreDeath(id: i32): void {}

export function setDeathHandler(handler: (id: i32) => void): void {
    onDeath = handler;
}

export function coolDownDamage(dt: f64): void {
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (!isOn(id, DAMAGE)) continue;
        if (unchecked(damageRemaining[id]) > 0) {
            unchecked(damageRemaining[id] -= dt);
        }
    }
}

export function takeDamage(id: i32, amount: f64): void {
    unchecked(health[id] -= amount);
    if (unchecked(health[id]) <= 0 && !unchecked(isDead[id])) {
        unchecked(isDead[id] = true);
        onDeath(id);
    }
}

function strike(dealer: i32, target: i32): void {
    if (unchecked(damageRemaining[dealer]) > 0) return;
    takeDamage(target, unchecked(damageValue[dealer]));
    unchecked(damageRemaining[dealer] = damageCooldown[dealer]);
}

function canHurt(dealer: i32, target: i32): bool {
    return isOn(dealer, DAMAGE) && isOn(target, HEALTH) && (unchecked(deals[dealer]) & unchecked(hurtBy[target])) !== 0;
}

export function exchangeDamage(a: i32, b: i32): void {
    if (canHurt(a, b)) strike(a, b);
    if (canHurt(b, a)) strike(b, a);
}

