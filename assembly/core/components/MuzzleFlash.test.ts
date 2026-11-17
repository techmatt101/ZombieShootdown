import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Light } from './Light';
import { Material } from './Material';
import { FLASH_LIGHT_DURATION, FlashGlow, MuzzleFlash } from './MuzzleFlash';
import { Entity, EntityKind } from '../Entity';
import { spawnGun, spawnMuzzleFlash } from '../factories/WeaponFactory';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Pool, PoolFactory } from '../../lib/Pool';

const CLOSE: f64 = 0.005;
const GLOW_REACH: f64 = 7;

class BulletFactory extends PoolFactory<Entity> {
    create(): Entity {
        return new Entity(EntityKind.BULLET, new Point(0, 0, 0), new Box(8, 5));
    }
}

class FlashFixture {
    constructor(public muzzle: Point, public glowPos: Point, public material: Material, public light: Light, public muzzleFlash: MuzzleFlash) {}
}

function setUp(): FlashFixture {
    const muzzle = new Point(100, 50, Math.PI / 2);
    const glowPos = new Point(0, 0, 0);
    const material = new Material();
    const light = new Light(new Point(0, 0, 0), 600).brightness(0);
    const muzzleFlash = new MuzzleFlash(light, new FlashGlow(glowPos, material, muzzle, GLOW_REACH));
    muzzleFlash.reset();
    return new FlashFixture(muzzle, glowPos, material, light, muzzleFlash);
}

describe('MuzzleFlash', () => {
    test('stays dark and hidden until the gun fires', () => {
        const fixture = setUp();
        expect(fixture.light.isLit).equal(false);
        expect(fixture.material.active).equal(false);
        expect(fixture.muzzleFlash.isFlashing).equal(false);
    });

    test('lights up the surroundings and shows the glow at full strength on each shot, then fades both out', () => {
        const fixture = setUp();
        const light = fixture.light, material = fixture.material, muzzleFlash = fixture.muzzleFlash;
        muzzleFlash.trigger();
        expect(light.intensity).equal(1);
        expect(material.active).equal(true);
        expect(material.opacity).equal(1);
        muzzleFlash.update(FLASH_LIGHT_DURATION / 2);
        expect(light.intensity).closeTo(0.25, CLOSE);
        expect(material.opacity).closeTo(0.25, CLOSE);
        muzzleFlash.update(FLASH_LIGHT_DURATION);
        expect(light.isLit).equal(false);
        expect(material.active).equal(false);
        expect(muzzleFlash.isFlashing).equal(false);
    });

    test('keeps the glow at the tip of the barrel while the gun moves', () => {
        const fixture = setUp();
        const glowPos = fixture.glowPos;
        fixture.muzzleFlash.trigger();
        expect(glowPos.x).closeTo(100, CLOSE);
        expect(glowPos.y).closeTo(57, CLOSE);
        fixture.muzzle.set(200, 50);
        fixture.muzzleFlash.update(FLASH_LIGHT_DURATION / 4);
        expect(glowPos.x).closeTo(200, CLOSE);
    });

    test('can flash brighter than an ordinary light, fading the same way', () => {
        const light = new Light(new Point(0, 0, 0), 600).brightness(0);
        const muzzleFlash = new MuzzleFlash(light, new FlashGlow(new Point(0, 0, 0), new Material(), new Point(0, 0, 0), GLOW_REACH), 3);
        muzzleFlash.trigger();
        expect(light.intensity).equal(3);
        muzzleFlash.update(FLASH_LIGHT_DURATION / 2);
        expect(light.intensity).closeTo(0.75, CLOSE);
    });

    test('goes dark when reset mid-flash', () => {
        const fixture = setUp();
        fixture.muzzleFlash.trigger();
        fixture.muzzleFlash.reset();
        expect(fixture.light.isLit).equal(false);
        expect(fixture.material.active).equal(false);
    });

    test('flashes whenever the gun actually fires, lighting from the shooter with an additive glow', () => {
        const gun = spawnGun(new Pool<Entity>(new BulletFactory())).components.gun!;
        const shooter = new Entity(EntityKind.PLAYER, new Point(300, 400, 0), new Box(48, 48));
        const flash = spawnMuzzleFlash(gun, shooter);
        const light = flash.components.light!;
        expect(light.pos === <Vector>shooter.pos).equal(true);
        expect(light.isSight).equal(false);
        expect(flash.components.material!.isAdditive).equal(true);
        expect(flash.components.material!.texture).notNull();
        const muzzleFlash = flash.components.muzzleFlash!;
        expect(muzzleFlash.isFlashing).equal(false);
        gun.attack();
        expect(muzzleFlash.isFlashing).equal(true);
        expect(light.intensity).greaterThan(1);
        muzzleFlash.update(FLASH_LIGHT_DURATION);
        gun.attack();
        expect(muzzleFlash.isFlashing).equal(false);
    });
});
