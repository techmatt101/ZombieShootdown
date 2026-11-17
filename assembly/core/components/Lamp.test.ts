import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { brokenLampSputter, Lamp, LampLook, SPUTTER_DURATION } from './Lamp';
import { Light, LightColour } from './Light';
import { Material } from './Material';
import { Vector } from '../../lib/geometry/Vector';
import { Texture } from '../../lib/Texture';

const LIT_TEXTURE_ID: i32 = 1;
const BROKEN_TEXTURE_ID: i32 = 2;
const GREEN = new LightColour(0.4, 1, 0.3);

function look(): LampLook {
    return new LampLook(new Texture(LIT_TEXTURE_ID, new Vector(0, 0), 28, 28), new Texture(BROKEN_TEXTURE_ID, new Vector(0, 0), 28, 28));
}

class LampFixture {
    constructor(public light: Light, public material: Material, public lamp: Lamp) {}
}

function lampWith(): LampFixture {
    const light = new Light(new Vector(0, 0), 300);
    const material = new Material();
    const lamp = new Lamp(light, material);
    return new LampFixture(light, material, lamp);
}

describe('brokenLampSputter', () => {
    test('sputters down to darkness once broken', () => {
        expect(brokenLampSputter(0, 0.2, 0)).greaterThan(0);
        expect(brokenLampSputter(SPUTTER_DURATION, 3, 0)).equal(0);
        expect(brokenLampSputter(SPUTTER_DURATION * 2, 3, 0)).equal(0);
    });
});

describe('Lamp', () => {
    test('switches on in its colour, glowing the same colour, with the lit look', () => {
        const fixture = lampWith();
        const light = fixture.light;
        const lampLook = look();
        fixture.lamp.switchOn(lampLook, GREEN, 7, false);
        expect(light.colour === GREEN).equal(true);
        expect(light.glowColour === GREEN).equal(true);
        expect(fixture.material.texture === lampLook.lit).equal(true);
        expect(light.intensity).greaterThan(0);
    });

    test('flickers around its own brightness, so dimmer fixtures stay dim', () => {
        const light = new Light(new Vector(0, 0), 300);
        const lamp = new Lamp(light, new Material(), 0.5);
        lamp.switchOn(look(), GREEN, 3, false);
        for (let i = 0; i < 20; i++) {
            lamp.update(0.5);
            expect(light.intensity).lessThanOrEqual(0.5);
            expect(light.intensity).greaterThan(0.1);
        }
    });

    test('breaks once, showing broken glass and going dark after sputtering', () => {
        const fixture = lampWith();
        const light = fixture.light, lamp = fixture.lamp;
        const lampLook = look();
        lamp.switchOn(lampLook, GREEN, 7, false);
        lamp.break();
        expect(lamp.isBroken).equal(true);
        expect(fixture.material.texture === lampLook.broken).equal(true);
        lamp.update(SPUTTER_DURATION);
        expect(light.intensity).equal(0);
        expect(light.isLit).equal(false);
    });

    test('can be switched on already broken and dark', () => {
        const fixture = lampWith();
        const lampLook = look();
        fixture.lamp.switchOn(lampLook, GREEN, 7, true);
        expect(fixture.material.texture === lampLook.broken).equal(true);
        expect(fixture.light.intensity).equal(0);
    });

    test('is whole again after being reset for reuse', () => {
        const lamp = lampWith().lamp;
        lamp.switchOn(look(), GREEN, 7, false);
        lamp.break();
        lamp.reset();
        expect(lamp.isBroken).equal(false);
    });
});
