import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { CHUNK_SIZE } from '../world/constants';
import { slotAt } from '../world/chunks';
import { SPRITE, facing, setEnabled } from '../entities/store';
import { spawnBullet, spawnDeadZombie, spawnLamp, spawnTorch, spawnZombie } from '../entities/factories';
import { MODE_AMBIENT, game } from '../game/state';
import { jumpToTarget } from '../game/camera';
import { refreshLitAreas, gatherLights, flickerLights } from '../systems/lights';
import { startSession, spawnPlayerRig } from '../game/session';
import {
    ADDITIVE_IN_SIGHT, FLOATS_PER_LIGHT, FLOATS_PER_SPRITE, INTS_PER_RUN, SCENE, SCENE_IN_SIGHT, buildFrame, fanCount, fansVersion,
    lights, lightsGlow, lightsQueued, markChunkBitmapReady, memoriesQueued, runs, runsQueued, shadowCount, sprites, spritesQueued,
} from './frame';
import { TEXTURE_PLAYER, TEXTURE_ZOMBIE, TEXTURE_ZOMBIE_EYES, chunkTexture, registerTexture } from './textures';
import { freshLevel, openRoom, SCREEN_CENTRE_X, SCREEN_CENTRE_Y } from '../testing/level';

function playerAt(x: f64, y: f64): i32 {
    freshLevel(openRoom(40));
    registerTexture(TEXTURE_PLAYER, 30, 90, true);
    registerTexture(TEXTURE_ZOMBIE, 28, 40, true);
    spawnPlayerRig(x, y);
    jumpToTarget();
    return game.player;
}

function runIndexWithTexture(textureId: i32): i32 {
    for (let i = 0; i < runsQueued(); i++) {
        if (runs[i * INTS_PER_RUN] === textureId) return i;
    }
    return -1;
}

describe('frame sprites', () => {
    test('writes each sprite as placement, rect, crop and tint, flagged when normal mapped', () => {
        const player = playerAt(600, 300);
        facing[player] = 0.5;
        buildFrame(true);
        const run = runIndexWithTexture(TEXTURE_PLAYER);
        expect(run).greaterThanOrEqual(0);
        const offset = runs[run * INTS_PER_RUN + 3] * FLOATS_PER_SPRITE;
        expect(sprites[offset]).equal(600);
        expect(sprites[offset + 1]).equal(300);
        expect(sprites[offset + 2]).equal(<f32>0.5);
        expect(sprites[offset + 3]).equal(1);
        expect(sprites[offset + 4]).equal(-24);
        expect(sprites[offset + 6]).equal(78);
        expect(sprites[offset + 9]).closeTo(72.0 / 90.0, 1e-6);
        expect(sprites[offset + 11]).closeTo(1, 1e-6);
        expect(sprites[offset + 15]).equal(1);
        expect(runs[run * INTS_PER_RUN + 1]).equal(1);
        expect(runs[run * INTS_PER_RUN + 2]).equal(SCENE);
    });

    test('draws untextured things as tinted black boxes with their opacity', () => {
        playerAt(600, 300);
        spawnBullet(620, 300, 0);
        buildFrame(true);
        const run = runIndexWithTexture(-1);
        const offset = runs[run * INTS_PER_RUN + 3] * FLOATS_PER_SPRITE;
        expect(sprites[offset + 12]).equal(0);
        expect(sprites[offset + 15]).equal(1);
    });

    test('groups runs of the same texture and kind, in z order with dead bodies under zombies under the player', () => {
        playerAt(600, 300);
        spawnZombie(700, 300, game.random);
        spawnZombie(750, 300, game.random);
        spawnDeadZombie(650, 300, 0);
        buildFrame(true);
        const dead = runIndexWithTexture(3), zombies = runIndexWithTexture(TEXTURE_ZOMBIE), player = runIndexWithTexture(TEXTURE_PLAYER);
        expect(dead).lessThan(zombies);
        expect(zombies).lessThan(player);
        expect(runs[zombies * INTS_PER_RUN + 4]).equal(2);
        expect(runs[zombies * INTS_PER_RUN + 2]).equal(SCENE_IN_SIGHT);
    });

    test('adds glowing eyes after everything else, only shown where the zombie is in sight', () => {
        playerAt(600, 300);
        spawnZombie(700, 300, game.random);
        buildFrame(true);
        const eyes = runIndexWithTexture(TEXTURE_ZOMBIE_EYES);
        expect(eyes).equal(runsQueued() - 1);
        expect(runs[eyes * INTS_PER_RUN + 2]).equal(ADDITIVE_IN_SIGHT);
    });

    test('culls sprites outside the camera view and hides switched-off sprites', () => {
        playerAt(600, 300);
        buildFrame(true);
        const visible = spritesQueued();
        spawnZombie(5000, 300, game.random);
        const lamp = spawnLamp(650, 300, 0, false);
        setEnabled(lamp, SPRITE, false);
        buildFrame(true);
        expect(spritesQueued()).equal(visible);
    });

    test('draws only chunks whose bitmap has arrived, normal mapped when it has normals', () => {
        startSession(1234, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        buildFrame(true);
        expect(runIndexWithTexture(chunkTexture(slotAt(0, 0)))).equal(-1);
        registerTexture(chunkTexture(slotAt(0, 0)), CHUNK_SIZE, CHUNK_SIZE, true);
        expect(markChunkBitmapReady(slotAt(0, 0), 5, 5)).equal(false);
        expect(markChunkBitmapReady(slotAt(0, 0), 0, 0)).equal(true);
        buildFrame(true);
        const run = runIndexWithTexture(chunkTexture(slotAt(0, 0)));
        expect(run).equal(0);
        expect(runs[1]).equal(1);
    });
});

describe('frame lights', () => {
    test('writes every shining light in the GPU light layout, cones as aim and edge cosines', () => {
        const player = playerAt(600, 300);
        facing[player] = 0;
        const torch = spawnTorch(player);
        flickerLights(0.1);
        gatherLights();
        refreshLitAreas();
        buildFrame(true);
        expect(lightsQueued()).greaterThanOrEqual(2);
        expect(lights[0]).equal(600);
        expect(lights[2]).equal(1400);
        expect(lights[11]).equal(1);
        expect(lights[14]).equal(-2);
        let torchOffset = -1;
        for (let i = 0; i < lightsQueued(); i++) {
            if (lights[i * FLOATS_PER_LIGHT + 2] === 700) torchOffset = i * FLOATS_PER_LIGHT;
        }
        expect(torchOffset).greaterThan(0);
        expect(lights[torchOffset + 12]).closeTo(1, 1e-6);
        expect(lights[torchOffset + 14]).closeTo(<f32>Math.cos(0.6), 1e-6);
        expect(lights[torchOffset + 15]).closeTo(1, 1e-6);
        expect(lights[torchOffset + 16]).closeTo(1.8, 1e-6);
        expect(torch).greaterThan(0);
    });

    test('builds a fan for each lit area and rebuilds them only when something changed', () => {
        playerAt(600, 300);
        gatherLights();
        refreshLitAreas();
        buildFrame(true);
        expect(fanCount[0]).greaterThan(0);
        const version = fansVersion();
        gatherLights();
        refreshLitAreas();
        buildFrame(true);
        expect(fansVersion()).equal(version);
    });

    test('casts shadows from bodies for coloured lights but never for sight', () => {
        playerAt(600, 300);
        spawnLamp(700, 300, 0, false);
        spawnZombie(800, 300, game.random);
        flickerLights(0.1);
        gatherLights();
        refreshLitAreas();
        buildFrame(true);
        expect(shadowCount[0]).equal(0);
        let shadowed = 0;
        for (let i = 1; i < lightsQueued(); i++) shadowed += shadowCount[i];
        expect(shadowed).greaterThan(0);
        expect(lightsGlow()).equal(true);
    });

    test('lists remembered chunks in view once the player has seen them', () => {
        startSession(1234, MODE_AMBIENT, SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
        gatherLights();
        refreshLitAreas();
        buildFrame(true);
        expect(memoriesQueued()).greaterThan(0);
    });

    test('lights nothing when the frame is unlit', () => {
        playerAt(600, 300);
        gatherLights();
        buildFrame(false);
        expect(lightsQueued()).equal(0);
        expect(memoriesQueued()).equal(0);
        expect(spritesQueued()).greaterThan(0);
    });
});
