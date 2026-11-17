import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { colourIndexFor, spawnLamp } from './LampFactory';
import { spawnPlayer } from './PlayerFactory';
import { WALL_LIGHT_COLOURS, fitWallLight, spawnWallLight } from './WallLightFactory';
import { spawnBullet } from './WeaponFactory';
import { spawnZombie } from './EnemyFactory';
import { LightColour } from '../components/Light';
import { Entity } from '../Entity';
import { TEXTURE_WALL_LIGHT_LIT } from '../render/textures';
import { CollisionSystem } from '../systems/CollisionSystem';
import { InputState } from '../../lib/InputState';
import { Vector } from '../../lib/geometry/Vector';
import { Random } from '../../world/random';

function mountedLight(x: f64 = 100, y: f64 = 200, facing: f64 = Math.PI / 2, tintRoll: f64 = 0, isBroken: bool = false): Entity {
    const wallLight = spawnWallLight();
    fitWallLight(wallLight, x, y, facing, tintRoll, isBroken);
    return wallLight;
}

function wallLightColourFor(tintRoll: f64): LightColour {
    return WALL_LIGHT_COLOURS[colourIndexFor(tintRoll, WALL_LIGHT_COLOURS.length)];
}

describe('wallLightColourFor', () => {
    test('picks an old-bulb colour for every tint roll', () => {
        const last = WALL_LIGHT_COLOURS[WALL_LIGHT_COLOURS.length - 1];
        expect(wallLightColourFor(0) === WALL_LIGHT_COLOURS[0]).equal(true);
        expect(wallLightColourFor(0.999) === last).equal(true);
        expect(wallLightColourFor(1) === last).equal(true);
    });
});

describe('spawnWallLight', () => {
    test('shines a cone into the room the way it faces, from where it is mounted', () => {
        const wallLight = mountedLight(100, 200, Math.PI / 2, 0.6);
        const light = wallLight.components.light!;
        expect(light.pos === wallLight.pos).equal(true);
        expect(wallLight.pos.x).equal(100);
        expect(wallLight.pos.y).equal(200);
        expect(wallLight.pos.direction).equal(Math.PI / 2);
        expect(light.cone!.aim === wallLight.pos).equal(true);
        expect(light.cone!.halfAngle).greaterThan(1);
        expect(light.cone!.halfAngle).lessThan(Math.PI / 2);
        expect(light.colour === wallLightColourFor(0.6)).equal(true);
        expect(light.isSight).equal(false);
    });

    test('is dimmer and shorter-reaching than a lamp', () => {
        const wall = mountedLight().components.light!;
        const lamp = spawnLamp().components.light!;
        expect(wall.radius).lessThan(lamp.radius);
        expect(wall.intensity).lessThanOrEqual(0.55);
        expect(wall.glow).equal(0);
    });

    test('breaks when a bullet hits it, and sputters out', () => {
        const wallLight = mountedLight(100, 0);
        const bullet = spawnBullet();
        const system = new CollisionSystem();
        system.add(wallLight);
        system.add(bullet);
        bullet.components.movement!.stepStart.set(0, 0);
        bullet.pos.set(200, 0);
        system.update(1);
        expect(wallLight.components.lamp!.isBroken).equal(true);
        expect(bullet.active).equal(false);
        for (let i = 0; i < 20; i++) wallLight.update(1);
        expect(wallLight.components.light!.intensity).equal(0);
    });

    test('stays fixed to the wall: the player and zombies pass it without bumping, and it casts no shadow', () => {
        const wallLight = mountedLight(10, 0);
        const player = spawnPlayer(new Vector(0, 0), new InputState());
        const zombie = spawnZombie(player, new Random(1));
        zombie.pos.set(15, 5);
        const system = new CollisionSystem();
        system.add(wallLight);
        system.add(player);
        system.add(zombie);
        system.update(1);
        expect(wallLight.pos.x).equal(10);
        expect(wallLight.pos.y).equal(0);
        expect(wallLight.components.movement).isNull();
        expect(wallLight.components.shadowCaster).isNull();
        expect(wallLight.components.collision!.canCollideWith(player.components.collision!)).equal(false);
    });

    test('is mounted whole or already broken, as remembered', () => {
        const broken = mountedLight(0, 0, 0, 0.3, true);
        expect(broken.components.lamp!.isBroken).equal(true);
        expect(broken.components.light!.intensity).equal(0);
        fitWallLight(broken, 0, 0, 0, 0.3, false);
        expect(broken.components.lamp!.isBroken).equal(false);
        expect(broken.components.health!.isDead).equal(false);
    });

    test('shows a normal-mapped sconce in its light\'s colour, shared between lights of the same colour', () => {
        const first = mountedLight(0, 0, 0, 0.1).components.material!.texture;
        const second = mountedLight(50, 0, 0, 0.1).components.material!.texture;
        const other = mountedLight(0, 50, 0, 0.9).components.material!.texture;
        const broken = mountedLight(0, 0, 0, 0.1, true).components.material!.texture;
        expect(first).notNull();
        expect(first!.id).equal(TEXTURE_WALL_LIGHT_LIT);
        expect(second === first).equal(true);
        expect(other !== first).equal(true);
        expect(broken !== first).equal(true);
    });

    test('flickers out of step with its neighbours', () => {
        const a = mountedLight(100, 200), b = mountedLight(184, 200);
        const intensities = new Set<i32>();
        for (let i = 0; i < 5; i++) {
            a.update(1);
            b.update(1);
            intensities.add(<i32>Math.round(a.components.light!.intensity * 1000));
            intensities.add(<i32>Math.round(b.components.light!.intensity * 1000));
        }
        expect(intensities.size).greaterThan(5);
    });
});
