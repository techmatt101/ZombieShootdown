import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { TILE_SIZE } from '../world/constants';
import { AI, facing, isOn, posX, posY, setEnabled } from '../entities/store';
import { canSeePlayer, chaseSpeed, goalTime, hasWanderTarget, isSearching, moveSpeed, moveX, moveY } from '../entities/components';
import { spawnPlayer, spawnZombie } from '../entities/factories';
import { MAX_SEARCH_TIME, WANDER_SPEED, steerZombies, think, thinkInTurn } from './ai';
import { freshLevel, openRoom } from '../testing/level';
import { game } from '../game/state';

const ROOM_WITH_WALL: string[] = [
    '####################',
    '#..................#',
    '#........#.........#',
    '#........#.........#',
    '#........#.........#',
    '#..................#',
    '####################',
];

let player: i32 = -1;
let zombie: i32 = -1;

function zombieFacing(direction: f64, zombieX: f64, zombieY: f64, playerX: f64, playerY: f64, rows: string[] = openRoom(60)): void {
    freshLevel(rows);
    player = spawnPlayer(playerX, playerY);
    game.player = player;
    zombie = spawnZombie(zombieX, zombieY, game.random);
    facing[zombie] = direction;
}

function seesAfterThinking(): bool {
    think(zombie, player);
    return canSeePlayer[zombie];
}

describe('zombie AI', () => {
    test('chases at its own chase speed when the player is in its field of view', () => {
        zombieFacing(0, 200, 200, 600, 200);
        expect(seesAfterThinking()).equal(true);
        steerZombies(player, 1);
        expect(moveSpeed[zombie]).equal(chaseSpeed[zombie]);
        expect(moveX[zombie]).greaterThan(0);
    });

    test('sees the player anywhere inside its view cone, not just straight ahead', () => {
        zombieFacing(0.9, 200, 200, 600, 600);
        expect(seesAfterThinking()).equal(true);
    });

    test('does not notice a player standing behind it', () => {
        zombieFacing(Math.PI, 200, 200, 600, 200);
        expect(seesAfterThinking()).equal(false);
    });

    test('does not notice a player off to its side, outside its field of view', () => {
        zombieFacing(0, 200, 200, 210, 600);
        expect(seesAfterThinking()).equal(false);
    });

    test('sees exactly as far as its sight distance and no further', () => {
        zombieFacing(0, 100, 200, 1500, 200);
        expect(seesAfterThinking()).equal(true);
        zombieFacing(0, 100, 200, 1501, 200);
        expect(seesAfterThinking()).equal(false);
    });

    test('cannot see the player through walls and wanders slowly instead', () => {
        zombieFacing(0, 4 * TILE_SIZE, 3.5 * TILE_SIZE, 15 * TILE_SIZE, 3.5 * TILE_SIZE, ROOM_WITH_WALL);
        expect(seesAfterThinking()).equal(false);
        steerZombies(player, 1);
        expect(moveSpeed[zombie]).equal(WANDER_SPEED);
    });

    test('heads at chase speed for where it last saw the player once they slip out of view', () => {
        zombieFacing(0, 200, 200, 600, 200);
        think(zombie, player);
        posY[player] = 2000;
        think(zombie, player);
        expect(canSeePlayer[zombie]).equal(false);
        expect(isSearching[zombie]).equal(true);
        steerZombies(player, 1);
        expect(moveSpeed[zombie]).equal(chaseSpeed[zombie]);
        expect(facing[zombie]).closeTo(0, 1e-9);
    });

    test('goes back to wandering once it reaches the last seen position and the player is gone', () => {
        zombieFacing(0, 200, 200, 600, 200);
        think(zombie, player);
        posY[player] = 2000;
        posX[zombie] = 595;
        think(zombie, player);
        expect(isSearching[zombie]).equal(false);
    });

    test('gives up on a last seen position it cannot reach in time', () => {
        zombieFacing(0, 200, 200, 600, 200);
        think(zombie, player);
        posY[player] = 2000;
        goalTime[zombie] = MAX_SEARCH_TIME + 1;
        think(zombie, player);
        expect(isSearching[zombie]).equal(false);
        expect(hasWanderTarget[zombie]).equal(true);
    });

    test('keeps facing the player while chasing, so a moving player stays in view', () => {
        zombieFacing(0, 200, 200, 600, 200);
        think(zombie, player);
        posY[player] = 600;
        steerZombies(player, 1);
        expect(facing[zombie]).closeTo(Math.atan2(400, 400), 1e-9);
    });

    test('lets a limited number of zombies think each frame, in turn', () => {
        zombieFacing(Math.PI, 200, 200, 600, 200);
        for (let i = 0; i < 11; i++) {
            const extra = spawnZombie(200 + <f64>i * 30, 300, game.random);
            facing[extra] = 0;
            posX[player] = 1000;
            posY[player] = 300;
        }
        thinkInTurn(player);
        let seeing = 0;
        for (let id = 0; id < 20; id++) {
            if (isOn(id, AI) && canSeePlayer[id]) seeing++;
        }
        expect(seeing).equal(7);
        thinkInTurn(player);
        seeing = 0;
        for (let id = 0; id < 20; id++) {
            if (isOn(id, AI) && canSeePlayer[id]) seeing++;
        }
        expect(seeing).equal(11);
    });

    test('stops thinking for itself when switched off', () => {
        zombieFacing(0, 200, 200, 600, 200);
        setEnabled(zombie, AI, false);
        thinkInTurn(player);
        expect(canSeePlayer[zombie]).equal(false);
    });
});
