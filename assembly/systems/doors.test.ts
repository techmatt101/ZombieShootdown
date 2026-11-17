import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { DOOR, FLOOR, TILE_SIZE } from '../world/constants';
import { tileAt } from '../world/tileMap';
import { NO_ENTITY, posX, posY } from '../entities/store';
import { doorOpen, texture } from '../entities/components';
import { spawnDoor, spawnPlayer } from '../entities/factories';
import { DOOR_SIDE_LEFT, DOOR_SIDE_TOP } from '../world/generateChunk';
import { doorTexture } from '../render/textures';
import { setDoorOpen, toggleDoor } from './doors';
import { interact, nearestInteractable } from './interaction';
import { freshLevel, openRoom } from '../testing/level';

describe('doors', () => {
    test('write their tiles and texture to match their state', () => {
        freshLevel(openRoom(16));
        const door = spawnDoor(0, 0, DOOR_SIDE_TOP, 4, 3, false);
        setDoorOpen(door, false);
        expect(tileAt(4, 0)).equal(DOOR);
        expect(tileAt(6, 0)).equal(DOOR);
        expect(texture[door]).equal(doorTexture(DOOR_SIDE_TOP, 3, false));
        setDoorOpen(door, true);
        expect(tileAt(5, 0)).equal(FLOOR);
        expect(texture[door]).equal(doorTexture(DOOR_SIDE_TOP, 3, true));
    });

    test('fit over a left edge vertically', () => {
        freshLevel(openRoom(16));
        const door = spawnDoor(0, 0, DOOR_SIDE_LEFT, 5, 2, true);
        expect(posX[door]).equal(TILE_SIZE / 2);
        expect(posY[door]).equal(5 * TILE_SIZE + TILE_SIZE);
        setDoorOpen(door, false);
        expect(tileAt(0, 5)).equal(DOOR);
        expect(tileAt(0, 6)).equal(DOOR);
        expect(tileAt(0, 7)).notEqual(DOOR);
    });

    test('move the opener out of the doorway, to the side they are on, when closing', () => {
        freshLevel(openRoom(16));
        const door = spawnDoor(0, 0, DOOR_SIDE_TOP, 4, 2, true);
        setDoorOpen(door, true);
        const player = spawnPlayer(posX[door], posY[door] + 5);
        toggleDoor(door, player);
        expect(doorOpen[door]).equal(false);
        expect(posY[player]).equal(posY[door] + TILE_SIZE / 2 + 24 + 1);
    });
});

describe('interaction', () => {
    test('targets the nearest interactable in reach and toggles a door on press', () => {
        freshLevel(openRoom(16));
        const door = spawnDoor(0, 0, DOOR_SIDE_TOP, 4, 2, false);
        const player = spawnPlayer(posX[door], posY[door] + 50);
        expect(interact(player, false)).equal(door);
        expect(doorOpen[door]).equal(false);
        interact(player, true);
        expect(doorOpen[door]).equal(true);
    });

    test('has no target when nothing is within reach', () => {
        freshLevel(openRoom(16));
        const door = spawnDoor(0, 0, DOOR_SIDE_TOP, 4, 2, false);
        const player = spawnPlayer(posX[door], posY[door] + 200);
        expect(nearestInteractable(player)).equal(NO_ENTITY);
    });
});
