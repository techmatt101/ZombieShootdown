import { describe, expect, it } from 'vitest';
import type { Entity } from 'apparatus/sim/core/Entity';
import { Material } from 'apparatus/sim/core/components/Material';
import { Box } from 'apparatus/sim/geometry/Box';
import { Point } from 'apparatus/sim/geometry/Point';
import { Pool, PoolFactory } from 'apparatus/sim/util/Pool';
import { Light } from 'apparatus/lighting/sim/Light';
import { NO_SPRITE } from '../../contract/sprites/zsSprites';
import { spawnGun, spawnMuzzleFlash } from '../entities/weapons';
import { ZsKind, zsEntity } from '../entities/zsEntity';
import { slotsOf } from '../ZsSlots';
import { FLASH_LIGHT_DURATION, FlashGlow, MuzzleFlash } from './MuzzleFlash';

const CLOSE_DIGITS = 2;
const GLOW_REACH = 7;

class BulletFactory extends PoolFactory<Entity> {
    create() : Entity {
        return zsEntity(ZsKind.BULLET, new Point(0, 0, 0), new Box(8, 5));
    }
}

interface FlashFixture {
    muzzle : Point;
    glowPos : Point;
    material : Material;
    light : Light;
    muzzleFlash : MuzzleFlash;
}

function setUp() : FlashFixture {
    const muzzle = new Point(100, 50, Math.PI / 2);
    const glowPos = new Point(0, 0, 0);
    const material = new Material();
    const light = new Light(new Point(0, 0, 0), 600).brightness(0);
    const muzzleFlash = new MuzzleFlash(light, new FlashGlow(glowPos, material, muzzle, GLOW_REACH));
    muzzleFlash.reset();
    return { muzzle, glowPos, material, light, muzzleFlash };
}

describe('MuzzleFlash', () => {
    it('stays dark and hidden until the gun fires', () => {
        const fixture = setUp();
        expect(fixture.light.isLit).toBe(false);
        expect(fixture.material.active).toBe(false);
        expect(fixture.muzzleFlash.isFlashing).toBe(false);
    });

    it('lights up the surroundings and shows the glow at full strength on each shot, then fades both out', () => {
        const fixture = setUp();
        const light = fixture.light, material = fixture.material, muzzleFlash = fixture.muzzleFlash;
        muzzleFlash.trigger();
        expect(light.intensity).toBe(1);
        expect(material.active).toBe(true);
        expect(material.opacity).toBe(1);
        muzzleFlash.update(FLASH_LIGHT_DURATION / 2);
        expect(light.intensity).toBeCloseTo(0.25, CLOSE_DIGITS);
        expect(material.opacity).toBeCloseTo(0.25, CLOSE_DIGITS);
        muzzleFlash.update(FLASH_LIGHT_DURATION);
        expect(light.isLit).toBe(false);
        expect(material.active).toBe(false);
        expect(muzzleFlash.isFlashing).toBe(false);
    });

    it('keeps the glow at the tip of the barrel while the gun moves', () => {
        const fixture = setUp();
        const glowPos = fixture.glowPos;
        fixture.muzzleFlash.trigger();
        expect(glowPos.x).toBeCloseTo(100, CLOSE_DIGITS);
        expect(glowPos.y).toBeCloseTo(57, CLOSE_DIGITS);
        fixture.muzzle.set(200, 50);
        fixture.muzzleFlash.update(FLASH_LIGHT_DURATION / 4);
        expect(glowPos.x).toBeCloseTo(200, CLOSE_DIGITS);
    });

    it('can flash brighter than an ordinary light, fading the same way', () => {
        const light = new Light(new Point(0, 0, 0), 600).brightness(0);
        const muzzleFlash = new MuzzleFlash(light, new FlashGlow(new Point(0, 0, 0), new Material(), new Point(0, 0, 0), GLOW_REACH), 3);
        muzzleFlash.trigger();
        expect(light.intensity).toBe(3);
        muzzleFlash.update(FLASH_LIGHT_DURATION / 2);
        expect(light.intensity).toBeCloseTo(0.75, CLOSE_DIGITS);
    });

    it('goes dark when reset mid-flash', () => {
        const fixture = setUp();
        fixture.muzzleFlash.trigger();
        fixture.muzzleFlash.reset();
        expect(fixture.light.isLit).toBe(false);
        expect(fixture.material.active).toBe(false);
    });

    it('flashes whenever the gun actually fires, lighting from the shooter with an additive glow', () => {
        const gun = slotsOf(spawnGun(new Pool<Entity>(new BulletFactory()))).gun!;
        const shooter = zsEntity(ZsKind.PLAYER, new Point(300, 400, 0), new Box(48, 48));
        const flash = spawnMuzzleFlash(gun, shooter);
        const slots = slotsOf(flash);
        const light = slots.light!;
        expect(light.pos === shooter.pos).toBe(true);
        expect(light.isSight).toBe(false);
        expect(slots.appearance!.isAdditive).toBe(true);
        expect(flash.components.material!.sprite).not.toBe(NO_SPRITE);
        const muzzleFlash = slots.muzzleFlash!;
        expect(muzzleFlash.isFlashing).toBe(false);
        gun.attack();
        expect(muzzleFlash.isFlashing).toBe(true);
        expect(light.intensity).toBeGreaterThan(1);
        muzzleFlash.update(FLASH_LIGHT_DURATION);
        gun.attack();
        expect(muzzleFlash.isFlashing).toBe(false);
    });
});
