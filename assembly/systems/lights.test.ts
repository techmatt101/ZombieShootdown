import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { SPRITE, facing, isOn, posX, posY } from '../entities/store';
import { intensity, lampBroken, opacity, texture, glowR, colourR, isSight } from '../entities/components';
import { spawnLamp, spawnWallLight, spawnMuzzleFlash, spawnPlayer, spawnTorch, spawnGun, SPUTTER_DURATION } from '../entities/factories';
import { TEXTURE_LAMP_BROKEN, TEXTURE_LAMP_LIT } from '../render/textures';
import { breakLamp, brokenLampSputter, fadeMuzzleFlash, flickerAt, flickerLights, frameLights, gatherLights, lightCount, triggerMuzzleFlash } from './lights';
import { freshLevel, openRoom } from '../testing/level';
import { camera, jumpToTarget } from '../game/camera';

describe('flicker', () => {
    test('hums close to full brightness, never brighter', () => {
        let brightest: f64 = 0;
        for (let t = 0; t < 2000; t++) {
            brightest = Math.max(brightest, flickerAt(<f64>t * 0.1, 3));
        }
        expect(brightest).lessThanOrEqual(1);
        expect(brightest).greaterThan(0.9);
    });

    test('now and then stutters dimly', () => {
        let dimmest: f64 = 1;
        for (let t = 0; t < 20000; t++) {
            dimmest = Math.min(dimmest, flickerAt(<f64>t * 0.1, 3));
        }
        expect(dimmest).lessThan(0.5);
    });

    test('flickers differently for each seed', () => {
        expect(flickerAt(10, 1) === flickerAt(10, 2)).equal(false);
    });

    test('flickers the torch around the brightness it is given', () => {
        freshLevel(openRoom(10));
        const torch = spawnTorch(spawnPlayer(100, 100));
        flickerLights(1);
        expect(intensity[torch]).greaterThan(1.7 * 0.8);
        expect(intensity[torch]).lessThanOrEqual(1.7);
    });
});

describe('lamps', () => {
    test('switch on in their colour, glowing the same colour, with the lit look', () => {
        freshLevel(openRoom(10));
        const lamp = spawnLamp(100, 100, 0, false);
        expect(colourR[lamp]).equal(0.45);
        expect(glowR[lamp]).equal(0.45);
        expect(texture[lamp]).equal(TEXTURE_LAMP_LIT);
        expect(isSight[lamp]).equal(false);
    });

    test('break once, showing broken glass and going dark after sputtering', () => {
        freshLevel(openRoom(10));
        const lamp = spawnLamp(100, 100, 0, false);
        breakLamp(lamp);
        expect(lampBroken[lamp]).equal(true);
        expect(texture[lamp]).equal(TEXTURE_LAMP_BROKEN);
        for (let i = 0; i < 70; i++) flickerLights(0.1);
        expect(intensity[lamp]).equal(0);
    });

    test('can be switched on already broken and dark', () => {
        freshLevel(openRoom(10));
        const lamp = spawnLamp(100, 100, 0.5, true);
        flickerLights(0.1);
        expect(intensity[lamp]).equal(0);
        expect(brokenLampSputter(SPUTTER_DURATION, 1, 1)).equal(0);
    });

    test('keep wall lights dimmer than lamps', () => {
        freshLevel(openRoom(10));
        const wallLight = spawnWallLight(100, 100, 0, 0, false);
        flickerLights(1);
        expect(intensity[wallLight]).lessThanOrEqual(0.55);
    });
});

describe('muzzle flash', () => {
    test('stays dark and hidden until the gun fires', () => {
        freshLevel(openRoom(10));
        const player = spawnPlayer(100, 100);
        const flash = spawnMuzzleFlash(player);
        expect(intensity[flash]).equal(0);
        expect(isOn(flash, SPRITE)).equal(false);
        fadeMuzzleFlash(flash, spawnGun(), 0.1);
        expect(isOn(flash, SPRITE)).equal(false);
        expect(intensity[flash]).equal(0);
    });

    test('lights up at full strength on each shot, then fades out', () => {
        freshLevel(openRoom(10));
        const player = spawnPlayer(100, 100);
        const flash = spawnMuzzleFlash(player);
        const gun = spawnGun();
        triggerMuzzleFlash(flash, gun);
        expect(intensity[flash]).equal(1.5);
        expect(opacity[flash]).equal(1);
        for (let i = 0; i < 13; i++) fadeMuzzleFlash(flash, gun, 0.1);
        expect(intensity[flash]).equal(0);
        expect(isOn(flash, SPRITE)).equal(false);
    });

    test('keeps the glow at the tip of the barrel while the gun moves', () => {
        freshLevel(openRoom(10));
        const player = spawnPlayer(100, 100);
        const flash = spawnMuzzleFlash(player);
        const gun = spawnGun();
        posX[gun] = 300;
        posY[gun] = 200;
        facing[gun] = Math.PI / 2;
        triggerMuzzleFlash(flash, gun);
        expect(posX[flash]).closeTo(300, 1e-9);
        expect(posY[flash]).closeTo(207, 1e-9);
    });
});

describe('gathering lights', () => {
    test('hands the lighting only the lights that are currently shining and can reach the view', () => {
        freshLevel(openRoom(10));
        const player = spawnPlayer(600, 300);
        camera.target = player;
        jumpToTarget();
        const lit = spawnLamp(700, 300, 0, false);
        const broken = spawnLamp(700, 350, 0, true);
        const far = spawnLamp(9000, 300, 0, false);
        flickerLights(0.1);
        gatherLights();
        let hasLit = false, hasBroken = false, hasFar = false, hasPlayer = false;
        for (let i = 0; i < lightCount(); i++) {
            const id = frameLights[i];
            if (id === lit) hasLit = true;
            if (id === broken) hasBroken = true;
            if (id === far) hasFar = true;
            if (id === player) hasPlayer = true;
        }
        expect(hasPlayer).equal(true);
        expect(hasLit).equal(true);
        expect(hasBroken).equal(false);
        expect(hasFar).equal(false);
    });
});
