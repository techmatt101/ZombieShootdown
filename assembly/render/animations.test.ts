import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { cropX, cropY } from '../entities/components';
import { spawnDeadZombie, spawnPlayer, spawnZombie } from '../entities/factories';
import { PLAYER_IDLE_FRAME, playAnimation, updateAnimation } from './animations';
import { freshLevel, openRoom } from '../testing/level';
import { game } from '../game/state';

describe('sprite animation', () => {
    test('advances to the frame whose time has been reached, then loops', () => {
        freshLevel(openRoom(4));
        const zombie = spawnZombie(50, 50, game.random);
        expect(cropY[zombie]).equal(0);
        updateAnimation(zombie, 2.5);
        expect(cropY[zombie]).equal(20);
        updateAnimation(zombie, 2);
        expect(cropY[zombie]).equal(0);
    });

    test('rests on its last frame when it only plays once, until it is played', () => {
        freshLevel(openRoom(4));
        const player = spawnPlayer(50, 50);
        expect(cropY[player]).equal(<f64>PLAYER_IDLE_FRAME * 18);
        updateAnimation(player, 5);
        expect(cropY[player]).equal(<f64>PLAYER_IDLE_FRAME * 18);
    });

    test('runs through once when played, then holds the last frame instead of looping', () => {
        freshLevel(openRoom(4));
        const player = spawnPlayer(50, 50);
        playAnimation(player);
        updateAnimation(player, 0.1);
        expect(cropY[player]).equal(0);
        updateAnimation(player, 0.5);
        expect(cropY[player]).equal(18);
        updateAnimation(player, 10);
        expect(cropY[player]).equal(<f64>PLAYER_IDLE_FRAME * 18);
    });

    test('falls, bursts into blood, then settles into a spreading pool that stays', () => {
        freshLevel(openRoom(4));
        const body = spawnDeadZombie(50, 50, 0);
        playAnimation(body);
        updateAnimation(body, 0.1);
        expect(cropX[body]).equal(1);
        updateAnimation(body, 2);
        expect(cropX[body]).equal(32);
        updateAnimation(body, 2);
        expect(cropX[body]).equal(64);
        updateAnimation(body, 30);
        expect(cropX[body]).equal(111);
    });
});
