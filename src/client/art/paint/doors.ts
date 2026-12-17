import { blankCanvas } from './canvas';
import { ATLAS_TILE_SIZE, QUARTER_TURN, type TileAtlas } from './tileAtlas';
import { DOOR_SIDE_TOP } from '../../../contract/sprites/zsSprites';

export const TILE_SIZE = 42;
const DOOR_ATLAS_ROW = 1;
const CLOSED_DOOR_ATLAS_COLUMN = 1;
const OPEN_DOOR_ATLAS_COLUMN = 2;
const HALF_TILE = TILE_SIZE / 2;
const SIDE_DOOR_QUARTER_TURNS = 1;
const UNTURNED = 0;

function paintDoorWith(atlas : CanvasImageSource, quarterTurns : number, width : number, isOpen : boolean) {
    const isTopDoor = quarterTurns === UNTURNED;
    const length = width * TILE_SIZE;
    const { canvas, ctx } = blankCanvas(isTopDoor ? length : TILE_SIZE, isTopDoor ? TILE_SIZE : length);
    ctx.imageSmoothingEnabled = false;
    const sourceX = (isOpen ? OPEN_DOOR_ATLAS_COLUMN : CLOSED_DOOR_ATLAS_COLUMN) * ATLAS_TILE_SIZE;
    for (let i = 0; i < width; i++) {
        const along = (i + 0.5) * TILE_SIZE;
        ctx.setTransform(1, 0, 0, 1, isTopDoor ? along : HALF_TILE, isTopDoor ? HALF_TILE : along);
        ctx.rotate(quarterTurns * QUARTER_TURN);
        ctx.drawImage(atlas, sourceX, DOOR_ATLAS_ROW * ATLAS_TILE_SIZE, ATLAS_TILE_SIZE, ATLAS_TILE_SIZE,
            -HALF_TILE, -HALF_TILE, TILE_SIZE, TILE_SIZE);
    }
    return canvas;
}

export function paintDoor(atlas : TileAtlas, side : number, width : number, isOpen : boolean) {
    const quarterTurns = side === DOOR_SIDE_TOP ? UNTURNED : SIDE_DOOR_QUARTER_TURNS;
    return {
        colours: paintDoorWith(atlas.colours, quarterTurns, width, isOpen),
        normals: paintDoorWith(atlas.turnedNormals[quarterTurns], quarterTurns, width, isOpen),
    };
}
