import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { MOVEMENT, SHADOW, has } from './store';
import {
    LAYER_ENEMY, LAYER_PLAYER, LAYER_PROJECTILE, LAYER_PROP, PLAYER_SHOT, ZOMBIE_BITE, coneHalfAngle, coneSoftEdge, collidesWith, colourR, colourG,
    colourB, deals, fade, hasCone, hurtBy, intensity, isHiddenOutOfSight, isSight, layer, lightAnchor, lightRadius, shadowRadius, bodyRadius, emissive,
} from './components';
import { VIEW_DISTANCE, spawnBullet, spawnLamp, spawnPlayer, spawnTorch, spawnWallLight, spawnZombie } from './factories';
import { TEXTURE_ZOMBIE_EYES } from '../render/textures';
import { freshLevel, openRoom } from '../testing/level';
import { game } from '../game/state';

describe('factories', () => {
    test('place a player that sees the whole screen without lighting anything, and can be bitten', () => {
        freshLevel(openRoom(4));
        const player = spawnPlayer(10, 10);
        expect(isSight[player]).equal(true);
        expect(lightRadius[player]).equal(VIEW_DISTANCE);
        expect(colourR[player] + colourG[player] + colourB[player]).equal(0);
        expect(layer[player]).equal(LAYER_PLAYER);
        expect(collidesWith[player]).equal(LAYER_ENEMY | LAYER_PROP);
        expect(hurtBy[player]).equal(ZOMBIE_BITE);
        expect(shadowRadius[player]).equal(bodyRadius[player]);
    });

    test('carry a torch: a long, yellowish cone aimed wherever the player faces, fading fast', () => {
        freshLevel(openRoom(4));
        const player = spawnPlayer(10, 10);
        const torch = spawnTorch(player);
        expect(lightAnchor[torch]).equal(player);
        expect(hasCone[torch]).equal(true);
        expect(coneSoftEdge[torch]).equal(coneHalfAngle[torch]);
        expect(colourB[torch]).lessThan(colourR[torch]);
        expect(fade[torch]).greaterThan(1);
        expect(intensity[torch]).greaterThan(1);
    });

    test('build an enemy that bites the player, takes shots, hides out of sight and has glowing eyes', () => {
        freshLevel(openRoom(4));
        const zombie = spawnZombie(10, 10, game.random);
        expect(collidesWith[zombie]).equal(LAYER_PLAYER | LAYER_ENEMY | LAYER_PROJECTILE | LAYER_PROP);
        expect(deals[zombie]).equal(ZOMBIE_BITE);
        expect(hurtBy[zombie]).equal(PLAYER_SHOT);
        expect(isHiddenOutOfSight[zombie]).equal(true);
        expect(emissive[zombie]).equal(TEXTURE_ZOMBIE_EYES);
        expect(has(zombie, SHADOW)).equal(true);
    });

    test('fire bullets that only hit enemies and props, and cast no shadow', () => {
        freshLevel(openRoom(4));
        const bullet = spawnBullet(10, 10, 0);
        expect(collidesWith[bullet]).equal(LAYER_ENEMY | LAYER_PROP);
        expect(deals[bullet]).equal(PLAYER_SHOT);
        expect(has(bullet, SHADOW)).equal(false);
    });

    test('make lamps props everything bumps into and shoves, casting small shadows', () => {
        freshLevel(openRoom(4));
        const lamp = spawnLamp(10, 10, 0.3, false);
        expect(layer[lamp]).equal(LAYER_PROP);
        expect(collidesWith[lamp]).equal(LAYER_PLAYER | LAYER_ENEMY | LAYER_PROJECTILE | LAYER_PROP);
        expect(has(lamp, MOVEMENT)).equal(true);
        expect(shadowRadius[lamp]).equal(bodyRadius[lamp]);
    });

    test('fix wall lights to the wall: only bullets hit them and they cast no shadow', () => {
        freshLevel(openRoom(4));
        const wallLight = spawnWallLight(10, 10, 0, 0.9, false);
        expect(collidesWith[wallLight]).equal(LAYER_PROJECTILE);
        expect(has(wallLight, MOVEMENT)).equal(false);
        expect(has(wallLight, SHADOW)).equal(false);
        expect(hasCone[wallLight]).equal(true);
        expect(lightRadius[wallLight]).lessThan(340);
    });
});
