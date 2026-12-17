import { describe, expect, it } from 'vitest';
import { Material } from 'apparatus/sim/core/components/Material';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { Light, LightColour } from 'apparatus/lighting/sim/Light';
import { ZsTexture, spriteOf } from '../../contract/sprites/zsSprites';
import { Lamp, LampLook, SPUTTER_DURATION, brokenLampSputter } from './Lamp';

const GREEN = new LightColour(0.4, 1, 0.3);

function look() : LampLook {
    return new LampLook(spriteOf(ZsTexture.LAMP_LIT, 0), spriteOf(ZsTexture.LAMP_BROKEN, 0));
}

interface LampFixture {
    light : Light;
    material : Material;
    lamp : Lamp;
}

function lampWith() : LampFixture {
    const light = new Light(new Vector(0, 0), 300);
    const material = new Material();
    const lamp = new Lamp(light, material);
    return { light, material, lamp };
}

describe('brokenLampSputter', () => {
    it('sputters down to darkness once broken', () => {
        expect(brokenLampSputter(0, 0.2, 0)).toBeGreaterThan(0);
        expect(brokenLampSputter(SPUTTER_DURATION, 3, 0)).toBe(0);
        expect(brokenLampSputter(SPUTTER_DURATION * 2, 3, 0)).toBe(0);
    });
});

describe('Lamp', () => {
    it('switches on in its colour, glowing the same colour, with the lit look', () => {
        const fixture = lampWith();
        const light = fixture.light;
        const lampLook = look();
        fixture.lamp.switchOn(lampLook, GREEN, 7, false);
        expect(light.colour === GREEN).toBe(true);
        expect(light.glowColour === GREEN).toBe(true);
        expect(fixture.material.sprite).toBe(lampLook.lit);
        expect(light.intensity).toBeGreaterThan(0);
    });

    it('flickers around its own brightness, so dimmer fixtures stay dim', () => {
        const light = new Light(new Vector(0, 0), 300);
        const lamp = new Lamp(light, new Material(), 0.5);
        lamp.switchOn(look(), GREEN, 3, false);
        for (let i = 0; i < 20; i++) {
            lamp.update(0.5);
            expect(light.intensity).toBeLessThanOrEqual(0.5);
            expect(light.intensity).toBeGreaterThan(0.1);
        }
    });

    it('breaks once, showing broken glass and going dark after sputtering', () => {
        const fixture = lampWith();
        const light = fixture.light, lamp = fixture.lamp;
        const lampLook = look();
        lamp.switchOn(lampLook, GREEN, 7, false);
        lamp.break();
        expect(lamp.isBroken).toBe(true);
        expect(fixture.material.sprite).toBe(lampLook.broken);
        lamp.update(SPUTTER_DURATION);
        expect(light.intensity).toBe(0);
        expect(light.isLit).toBe(false);
    });

    it('can be switched on already broken and dark', () => {
        const fixture = lampWith();
        const lampLook = look();
        fixture.lamp.switchOn(lampLook, GREEN, 7, true);
        expect(fixture.material.sprite).toBe(lampLook.broken);
        expect(fixture.light.intensity).toBe(0);
    });

    it('is whole again after being reset for reuse', () => {
        const lamp = lampWith().lamp;
        lamp.switchOn(look(), GREEN, 7, false);
        lamp.break();
        lamp.reset();
        expect(lamp.isBroken).toBe(false);
    });
});
