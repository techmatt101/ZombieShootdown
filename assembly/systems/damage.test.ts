import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { KIND_LAMP, createEntity } from '../entities/store';
import { PLAYER_SHOT, ZOMBIE_BITE, addDamage, addHealth, damageRemaining, health, isDead, setHealth } from '../entities/components';
import { coolDownDamage, exchangeDamage, setDeathHandler, takeDamage } from './damage';
import { freshLevel, openRoom } from '../testing/level';

let deaths: i32 = 0;

function countDeath(id: i32): void {
    deaths++;
}

function healthy(value: f64, vulnerableTo: u8): i32 {
    const id = createEntity(KIND_LAMP, 0, 0, 1, 1);
    addHealth(id, value, vulnerableTo);
    return id;
}

function biter(): i32 {
    const id = createEntity(KIND_LAMP, 0, 0, 1, 1);
    addDamage(id, 6, 1, ZOMBIE_BITE);
    return id;
}

describe('damage', () => {
    test('dies once when it drops to zero, and can be revived with set', () => {
        freshLevel(openRoom(4));
        deaths = 0;
        setDeathHandler(countDeath);
        const id = healthy(10, ZOMBIE_BITE);
        takeDamage(id, 6);
        expect(deaths).equal(0);
        takeDamage(id, 6);
        takeDamage(id, 6);
        expect(deaths).equal(1);
        expect(isDead[id]).equal(true);
        setHealth(id, 10);
        expect(isDead[id]).equal(false);
        takeDamage(id, 20);
        expect(deaths).equal(2);
    });

    test('lets the attacker hurt the defender no faster than its cooldown', () => {
        freshLevel(openRoom(4));
        const attacker = biter();
        const defender = healthy(100, ZOMBIE_BITE);
        exchangeDamage(attacker, defender);
        exchangeDamage(attacker, defender);
        expect(health[defender]).equal(94);
        coolDownDamage(0.6);
        exchangeDamage(attacker, defender);
        expect(health[defender]).equal(94);
        coolDownDamage(0.6);
        expect(damageRemaining[attacker]).lessThanOrEqual(0);
        exchangeDamage(defender, attacker);
        expect(health[defender]).equal(88);
    });

    test('only hurts things that are hurt by its kind of damage', () => {
        freshLevel(openRoom(4));
        const attacker = biter();
        const bulletProof = healthy(100, PLAYER_SHOT);
        exchangeDamage(attacker, bulletProof);
        expect(health[bulletProof]).equal(100);
    });
});
