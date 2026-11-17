import { DOOR as DOOR_TILE, FLOOR } from '../world/constants';
import { setTile } from '../world/tileMap';
import { DOOR_SIDE_TOP } from '../world/generateChunk';
import { height, posX, posY, width } from '../entities/store';
import { closedTexture, doorOpen, doorSide, doorTileX, doorTileY, doorTiles, openTexture, texture } from '../entities/components';
import { boxesOverlap } from './overlap';

const DOORWAY_CLEARANCE: f64 = 1;

export function setDoorOpen(door: i32, isOpen: bool): void {
    unchecked(doorOpen[door] = isOpen);
    const tile = isOpen ? FLOOR : DOOR_TILE;
    const isTopDoor = unchecked(doorSide[door]) === DOOR_SIDE_TOP;
    const firstX = unchecked(doorTileX[door]), firstY = unchecked(doorTileY[door]);
    const count = unchecked(doorTiles[door]);
    for (let i = 0; i < count; i++) {
        setTile(firstX + (isTopDoor ? i : 0), firstY + (isTopDoor ? 0 : i), tile);
    }
    unchecked(texture[door] = isOpen ? openTexture[door] : closedTexture[door]);
}

export function toggleDoor(door: i32, opener: i32): void {
    const isClosing = unchecked(doorOpen[door]);
    if (isClosing) {
        moveOutOfDoorway(door, opener);
    }
    setDoorOpen(door, !isClosing);
}

function moveOutOfDoorway(door: i32, entity: i32): void {
    const doorX = unchecked(posX[door]), doorY = unchecked(posY[door]);
    const doorWidth = unchecked(width[door]), doorHeight = unchecked(height[door]);
    const bodyWidth = unchecked(width[entity]), bodyHeight = unchecked(height[entity]);
    if (!boxesOverlap(doorX, doorY, doorWidth / 2, doorHeight / 2, unchecked(posX[entity]), unchecked(posY[entity]), bodyWidth / 2, bodyHeight / 2)) return;

    if (doorWidth > doorHeight) {
        const offsetToClear = doorHeight / 2 + bodyHeight / 2 + DOORWAY_CLEARANCE;
        const isAboveCentre = unchecked(posY[entity]) < doorY;
        unchecked(posY[entity] = doorY + (isAboveCentre ? -offsetToClear : offsetToClear));
    } else {
        const offsetToClear = doorWidth / 2 + bodyWidth / 2 + DOORWAY_CLEARANCE;
        const isLeftOfCentre = unchecked(posX[entity]) < doorX;
        unchecked(posX[entity] = doorX + (isLeftOfCentre ? -offsetToClear : offsetToClear));
    }
}
