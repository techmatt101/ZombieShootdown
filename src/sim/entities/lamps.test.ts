import { describe, expect, it } from 'vitest';
import type { Entity } from 'apparatus/sim/core/Entity';
import { CollisionLayer } from 'apparatus/sim/core/components/Collision';
import { CollisionSystem } from 'apparatus/sim/core/systems/CollisionSystem';
import { InputState } from 'apparatus/sim/input/InputState';
import { TileMap } from 'apparatus/sim/world/TileMap';
import { Random } from 'apparatus/contract/math/random';
import type { LightColour } from 'apparatus/lighting/sim/Light';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS } from '../../contract/input/ZsAction';
import { ZsTexture, textureOfSprite } from '../../contract/sprites/zsSprites';
import type { ZsChunkData } from '../../contract/world/ZsChunkData';
import { chunksFromRows } from '../testing/zsFixtures';
import { slotsOf } from '../ZsSlots';
import { LAMP_COLOURS, WALL_LIGHT_COLOURS, colourIndexFor, fitLamp, fitWallLight, spawnLamp, spawnWallLight } from './lamps';
import { spawnPlayer } from './player';
import { spawnBullet } from './weapons';
import { spawnZombie } from './zombies';

function litLamp(x = 0, y = 0) : Entity {
    const lamp = spawnLamp();
    fitLamp(lamp, x, y, 0, false);
    return lamp;
}

function lampColourFor(tintRoll : number) : LightColour {
    return LAMP_COLOURS[colourIndexFor(tintRoll, LAMP_COLOURS.length)];
}

function mountedLight(x = 100, y = 200, facing = Math.PI / 2, tintRoll = 0, isBroken = false) : Entity {
    const wallLight = spawnWallLight();
    fitWallLight(wallLight, x, y, facing, tintRoll, isBroken);
    return wallLight;
}

function wallLightColourFor(tintRoll : number) : LightColour {
    return WALL_LIGHT_COLOURS[colourIndexFor(tintRoll, WALL_LIGHT_COLOURS.length)];
}

function playerAt(x : number, y : number) : Entity {
    const player = spawnPlayer(new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS));
    player.pos.set(x, y);
    return player;
}

function shootAcross(target : Entity) : Entity {
    const bullet = spawnBullet();
    const system = new CollisionSystem();
    system.add(target);
    system.add(bullet);
    bullet.components.movement!.stepStart.set(0, 0);
    bullet.pos.set(200, 0);
    system.update(1);
    return bullet;
}

describe('lampColourFor', () => {
    it('picks a spooky colour for every tint roll', () => {
        const last = LAMP_COLOURS[LAMP_COLOURS.length - 1];
        expect(lampColourFor(0) === LAMP_COLOURS[0]).toBe(true);
        expect(lampColourFor(0.999) === last).toBe(true);
        expect(lampColourFor(1) === last).toBe(true);
    });
});

describe('spawnLamp', () => {
    it('is a coloured, glowing light that is not the player\'s eyes', () => {
        const lamp = litLamp();
        const light = slotsOf(lamp).light!;
        expect(light.colour === LAMP_COLOURS[0]).toBe(true);
        expect(light.glow).toBeGreaterThan(0);
        expect(light.isSight).toBe(false);
        expect(light.isLit).toBe(true);
        expect(textureOfSprite(lamp.components.material!.sprite)).toBe(ZsTexture.LAMP_LIT);
    });

    it('casts a small shadow from other lights, but none from its own light inside it', () => {
        const lamp = litLamp(30, 40);
        const caster = slotsOf(lamp).shadowCaster!;
        expect(caster.pos === lamp.pos).toBe(true);
        expect(caster.radius).toBeGreaterThan(0);
        expect(caster.radius).toBeLessThan(21);
        expect(slotsOf(lamp).light!.pos === lamp.pos).toBe(true);
    });

    it('is a prop that players, zombies, bullets and other lamps all bump into', () => {
        const collision = litLamp().components.collision!;
        expect(collision.layer).toBe(CollisionLayer.PROP);
        expect(collision.mask & CollisionLayer.PLAYER).not.toBe(0);
        expect(collision.mask & CollisionLayer.ENEMY).not.toBe(0);
        expect(collision.mask & CollisionLayer.PROJECTILE).not.toBe(0);
        expect(collision.mask & CollisionLayer.PROP).not.toBe(0);
    });

    it('breaks when a bullet hits it', () => {
        const lamp = litLamp(100, 0);
        const bullet = shootAcross(lamp);
        expect(slotsOf(lamp).lamp!.isBroken).toBe(true);
        expect(bullet.active).toBe(false);
    });

    it('gets shoved by the player walking into it', () => {
        const lamp = litLamp(10, 0);
        const player = playerAt(0, 0);
        const system = new CollisionSystem();
        system.add(player);
        system.add(lamp);
        system.update(1);
        expect(lamp.pos.x).toBeGreaterThan(10);
    });

    it('is placed whole or broken, as remembered', () => {
        const lamp = spawnLamp();
        fitLamp(lamp, 40, 50, 0.5, true);
        expect(lamp.pos.x).toBe(40);
        expect(lamp.pos.y).toBe(50);
        expect(slotsOf(lamp).lamp!.isBroken).toBe(true);
        fitLamp(lamp, 40, 50, 0.5, false);
        expect(slotsOf(lamp).lamp!.isBroken).toBe(false);
        expect(slotsOf(lamp).health!.isDead).toBe(false);
    });
});

describe('wallLightColourFor', () => {
    it('picks an old-bulb colour for every tint roll', () => {
        const last = WALL_LIGHT_COLOURS[WALL_LIGHT_COLOURS.length - 1];
        expect(wallLightColourFor(0) === WALL_LIGHT_COLOURS[0]).toBe(true);
        expect(wallLightColourFor(0.999) === last).toBe(true);
        expect(wallLightColourFor(1) === last).toBe(true);
    });
});

describe('spawnWallLight', () => {
    it('shines a cone into the room the way it faces, from where it is mounted', () => {
        const wallLight = mountedLight(100, 200, Math.PI / 2, 0.6);
        const light = slotsOf(wallLight).light!;
        expect(light.pos === wallLight.pos).toBe(true);
        expect(wallLight.pos.x).toBe(100);
        expect(wallLight.pos.y).toBe(200);
        expect(wallLight.pos.direction).toBe(Math.PI / 2);
        expect(light.cone!.aim === wallLight.pos).toBe(true);
        expect(light.cone!.halfAngle).toBeGreaterThan(1);
        expect(light.cone!.halfAngle).toBeLessThan(Math.PI / 2);
        expect(light.colour === wallLightColourFor(0.6)).toBe(true);
        expect(light.isSight).toBe(false);
    });

    it('is dimmer and shorter-reaching than a lamp', () => {
        const wall = slotsOf(mountedLight()).light!;
        const lamp = slotsOf(spawnLamp()).light!;
        expect(wall.radius).toBeLessThan(lamp.radius);
        expect(wall.intensity).toBeLessThanOrEqual(0.55);
        expect(wall.glow).toBe(0);
    });

    it('breaks when a bullet hits it, and sputters out', () => {
        const wallLight = mountedLight(100, 0);
        const bullet = shootAcross(wallLight);
        expect(slotsOf(wallLight).lamp!.isBroken).toBe(true);
        expect(bullet.active).toBe(false);
        for (let i = 0; i < 20; i++) wallLight.update(1);
        expect(slotsOf(wallLight).light!.intensity).toBe(0);
    });

    it('stays fixed to the wall: the player and zombies pass it without bumping, and it casts no shadow', () => {
        const wallLight = mountedLight(10, 0);
        const player = playerAt(0, 0);
        const zombie = spawnZombie(player, new TileMap<ZsChunkData>(chunksFromRows(['......'])), new Random(1));
        zombie.pos.set(15, 5);
        const system = new CollisionSystem();
        system.add(wallLight);
        system.add(player);
        system.add(zombie);
        system.update(1);
        expect(wallLight.pos.x).toBe(10);
        expect(wallLight.pos.y).toBe(0);
        expect(wallLight.components.movement).toBeNull();
        expect(slotsOf(wallLight).shadowCaster).toBeNull();
        expect(wallLight.components.collision!.canCollideWith(player.components.collision!)).toBe(false);
    });

    it('is mounted whole or already broken, as remembered', () => {
        const broken = mountedLight(0, 0, 0, 0.3, true);
        expect(slotsOf(broken).lamp!.isBroken).toBe(true);
        expect(slotsOf(broken).light!.intensity).toBe(0);
        fitWallLight(broken, 0, 0, 0, 0.3, false);
        expect(slotsOf(broken).lamp!.isBroken).toBe(false);
        expect(slotsOf(broken).health!.isDead).toBe(false);
    });

    it('shows a sconce sprite in its light\'s colour, shared between lights of the same colour', () => {
        const first = mountedLight(0, 0, 0, 0.1).components.material!.sprite;
        const second = mountedLight(50, 0, 0, 0.1).components.material!.sprite;
        const other = mountedLight(0, 50, 0, 0.9).components.material!.sprite;
        const broken = mountedLight(0, 0, 0, 0.1, true).components.material!.sprite;
        expect(textureOfSprite(first)).toBe(ZsTexture.WALL_LIGHT_LIT);
        expect(second).toBe(first);
        expect(other).not.toBe(first);
        expect(broken).not.toBe(first);
    });

    it('flickers out of step with its neighbours', () => {
        const a = mountedLight(100, 200), b = mountedLight(184, 200);
        const intensities = new Set<number>();
        for (let i = 0; i < 5; i++) {
            a.update(1);
            b.update(1);
            intensities.add(Math.round(slotsOf(a).light!.intensity * 1000));
            intensities.add(Math.round(slotsOf(b).light!.intensity * 1000));
        }
        expect(intensities.size).toBeGreaterThan(5);
    });
});
