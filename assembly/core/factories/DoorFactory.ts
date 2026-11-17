import { Entity, EntityKind } from '../Entity';
import { Material, ZIndexLayer } from '../components/Material';
import { Door, DoorTile } from '../components/Door';
import { Interactable } from '../components/Interactable';
import { DoorInteractionBehaviour } from '../behaviours/DoorInteractionBehaviour';
import { doorTexture } from '../render/textures';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Texture } from '../../lib/Texture';
import { CHUNK_TILES, TILE_SIZE } from '../../world/constants';
import { Chunk, ChunkDoor } from '../../world/Chunk';
import { DOOR_SIDE_TOP } from '../../world/generateChunk';
import { TileMap } from '../../world/TileMap';

const doorTextures: Map<i32, Texture> = new Map<i32, Texture>();

function doorTextureFor(side: i32, width: i32, isOpen: bool): Texture {
    const id = doorTexture(side, width, isOpen);
    if (doorTextures.has(id)) return doorTextures.get(id);
    const isTopDoor = side === DOOR_SIDE_TOP;
    const length = <f64>width * TILE_SIZE;
    const texture = new Texture(id, new Vector(), isTopDoor ? length : TILE_SIZE, isTopDoor ? TILE_SIZE : length);
    doorTextures.set(id, texture);
    return texture;
}

export function spawnDoor(tileMap: TileMap): Entity {
    const door = new Entity(EntityKind.DOOR, new Point(), new Box(TILE_SIZE, TILE_SIZE));
    const material = door.addComponent(new Material());
    material.zIndex = ZIndexLayer.BACKGROUND;
    const control = door.addComponent(new Door(door.geometry, material, tileMap));
    const interactable = door.addComponent(new Interactable());
    interactable.behaviours.openDoor = new DoorInteractionBehaviour().beOpenedBy(control);
    door.build();
    return door;
}

export function fitDoor(door: Entity, chunk: Chunk, chunkDoor: ChunkDoor, isOpen: bool): void {
    const isTopDoor = chunkDoor.side === DOOR_SIDE_TOP;
    const firstTileX = chunk.cx * CHUNK_TILES + (isTopDoor ? chunkDoor.start : 0);
    const firstTileY = chunk.cy * CHUNK_TILES + (isTopDoor ? 0 : chunkDoor.start);
    const tiles: DoorTile[] = [];
    for (let i = 0; i < chunkDoor.width; i++) {
        tiles.push(new DoorTile(firstTileX + (isTopDoor ? i : 0), firstTileY + (isTopDoor ? 0 : i)));
    }
    const widthInPixels = <f64>(isTopDoor ? chunkDoor.width : 1) * TILE_SIZE;
    const heightInPixels = <f64>(isTopDoor ? 1 : chunkDoor.width) * TILE_SIZE;
    door.geometry.width = widthInPixels;
    door.geometry.height = heightInPixels;
    door.pos.set(<f64>firstTileX * TILE_SIZE + widthInPixels / 2, <f64>firstTileY * TILE_SIZE + heightInPixels / 2);
    door.components.door!.fit(tiles, doorTextureFor(chunkDoor.side, chunkDoor.width, true), doorTextureFor(chunkDoor.side, chunkDoor.width, false), isOpen);
}
