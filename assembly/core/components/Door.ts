import { Component, ComponentDirectory, Entity } from '../Entity';
import { Material } from './Material';
import { Box } from '../../lib/geometry/Box';
import { boxesOverlap } from '../../lib/geometry/overlap';
import { Texture } from '../../lib/Texture';
import { DOOR, FLOOR } from '../../world/constants';
import { TileMap } from '../../world/TileMap';

const DOORWAY_CLEARANCE: f64 = 1;

export class DoorTile {
    constructor(public x: i32, public y: i32) {}
}

export abstract class DoorListener {
    abstract onToggled(door: Door): void;
}

export class Door extends Component {
    isOpen: bool = false;
    private material: Material;
    private tileMap: TileMap;
    private box: Box;
    private tiles: DoorTile[] = [];
    private openTexture: Texture | null = null;
    private closedTexture: Texture | null = null;
    private listeners: DoorListener[] = [];

    constructor(box: Box, material: Material, tileMap: TileMap) {
        super();
        this.box = box;
        this.material = material;
        this.tileMap = tileMap;
    }

    on(listener: DoorListener): void {
        this.listeners.push(listener);
    }

    fit(tiles: DoorTile[], openTexture: Texture, closedTexture: Texture, isOpen: bool): void {
        this.tiles = tiles;
        this.openTexture = openTexture;
        this.closedTexture = closedTexture;
        this.setOpen(isOpen);
    }

    toggle(opener: Entity): void {
        const isClosing = this.isOpen;
        if (isClosing) this.moveOutOfDoorway(opener);
        this.setOpen(!isClosing);
        const listeners = this.listeners;
        for (let i = 0; i < listeners.length; i++) {
            unchecked(listeners[i]).onToggled(this);
        }
    }

    build(components: ComponentDirectory): void {
        components.door = this;
    }

    private moveOutOfDoorway(entity: Entity): void {
        const door = this.box, body = entity.geometry;
        if (!boxesOverlap(door, body)) return;
        if (door.width > door.height) {
            const offsetToClear = door.height / 2 + body.height / 2 + DOORWAY_CLEARANCE;
            const isAboveCentre = body.pos.y < door.pos.y;
            entity.pos.y = door.pos.y + (isAboveCentre ? -offsetToClear : offsetToClear);
        } else {
            const offsetToClear = door.width / 2 + body.width / 2 + DOORWAY_CLEARANCE;
            const isLeftOfCentre = body.pos.x < door.pos.x;
            entity.pos.x = door.pos.x + (isLeftOfCentre ? -offsetToClear : offsetToClear);
        }
    }

    private setOpen(isOpen: bool): void {
        this.isOpen = isOpen;
        const tile = isOpen ? FLOOR : DOOR;
        const tiles = this.tiles;
        for (let i = 0; i < tiles.length; i++) {
            this.tileMap.setTile(unchecked(tiles[i]).x, unchecked(tiles[i]).y, tile);
        }
        const texture = isOpen ? this.openTexture : this.closedTexture;
        if (texture !== null) this.material.setTexture(texture);
    }
}
