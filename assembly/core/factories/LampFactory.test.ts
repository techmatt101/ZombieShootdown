import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { LAMP_COLOURS, colourIndexFor, fitLamp, spawnLamp } from './LampFactory';
import { spawnPlayer } from './PlayerFactory';
import { spawnBullet } from './WeaponFactory';
import { CollisionLayer } from '../components/Collision';
import { LightColour } from '../components/Light';
import { Entity } from '../Entity';
import { TEXTURE_LAMP_LIT } from '../render/textures';
import { CollisionSystem } from '../systems/CollisionSystem';
import { InputState } from '../../lib/InputState';
import { Vector } from '../../lib/geometry/Vector';

function litLamp(x: f64 = 0, y: f64 = 0): Entity {
    const lamp = spawnLamp();
    fitLamp(lamp, x, y, 0, false);
    return lamp;
}

function lampColourFor(tintRoll: f64): LightColour {
    return LAMP_COLOURS[colourIndexFor(tintRoll, LAMP_COLOURS.length)];
}

describe('lampColourFor', () => {
    test('picks a spooky colour for every tint roll', () => {
        const last = LAMP_COLOURS[LAMP_COLOURS.length - 1];
        expect(lampColourFor(0) === LAMP_COLOURS[0]).equal(true);
        expect(lampColourFor(0.999) === last).equal(true);
        expect(lampColourFor(1) === last).equal(true);
    });
});

describe('spawnLamp', () => {
    test('is a coloured, glowing light that is not the player\'s eyes', () => {
        const lamp = litLamp();
        const light = lamp.components.light!;
        expect(light.colour === LAMP_COLOURS[0]).equal(true);
        expect(light.glow).greaterThan(0);
        expect(light.isSight).equal(false);
        expect(light.isLit).equal(true);
        const texture = lamp.components.material!.texture;
        expect(texture).notNull();
        expect(texture!.id).equal(TEXTURE_LAMP_LIT);
    });

    test('casts a small shadow from other lights, but none from its own light inside it', () => {
        const lamp = litLamp(30, 40);
        const caster = lamp.components.shadowCaster!;
        expect(caster.pos === lamp.pos).equal(true);
        expect(caster.radius).greaterThan(0);
        expect(caster.radius).lessThan(21);
        expect(lamp.components.light!.pos === lamp.pos).equal(true);
    });

    test('is a prop that players, zombies, bullets and other lamps all bump into', () => {
        const collision = litLamp().components.collision!;
        expect(collision.layer).equal(CollisionLayer.PROP);
        expect(collision.mask & CollisionLayer.PLAYER).notEqual(0);
        expect(collision.mask & CollisionLayer.ENEMY).notEqual(0);
        expect(collision.mask & CollisionLayer.PROJECTILE).notEqual(0);
        expect(collision.mask & CollisionLayer.PROP).notEqual(0);
    });

    test('breaks when a bullet hits it', () => {
        const lamp = litLamp(100, 0);
        const bullet = spawnBullet();
        const system = new CollisionSystem();
        system.add(lamp);
        system.add(bullet);
        bullet.components.movement!.stepStart.set(0, 0);
        bullet.pos.set(200, 0);
        system.update(1);
        expect(lamp.components.lamp!.isBroken).equal(true);
        expect(bullet.active).equal(false);
    });

    test('gets shoved by the player walking into it', () => {
        const lamp = litLamp(10, 0);
        const player = spawnPlayer(new Vector(0, 0), new InputState());
        const system = new CollisionSystem();
        system.add(player);
        system.add(lamp);
        system.update(1);
        expect(lamp.pos.x).greaterThan(10);
    });

    test('is placed whole or broken, as remembered', () => {
        const lamp = spawnLamp();
        fitLamp(lamp, 40, 50, 0.5, true);
        expect(lamp.pos.x).equal(40);
        expect(lamp.pos.y).equal(50);
        expect(lamp.components.lamp!.isBroken).equal(true);
        fitLamp(lamp, 40, 50, 0.5, false);
        expect(lamp.components.lamp!.isBroken).equal(false);
        expect(lamp.components.health!.isDead).equal(false);
    });
});
