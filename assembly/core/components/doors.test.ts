import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Door, DoorListener, DoorTile } from './Door';
import { Interactable } from './Interactable';
import { Interactor } from './Interactor';
import { Material } from './Material';
import { DoorInteractionBehaviour } from '../behaviours/DoorInteractionBehaviour';
import { Entity, EntityKind } from '../Entity';
import { InteractionSystem } from '../systems/InteractionSystem';
import { InputAction, InputState } from '../../lib/InputState';
import { Box } from '../../lib/geometry/Box';
import { boxesOverlap } from '../../lib/geometry/overlap';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Texture } from '../../lib/Texture';
import { chunksFromRows } from '../../testing/worldFixtures';
import { DOOR, FLOOR, TILE_SIZE } from '../../world/constants';
import { TileMap } from '../../world/TileMap';

const OPEN_TEXTURE_ID: i32 = 1;
const CLOSED_TEXTURE_ID: i32 = 2;
const CLOSE: f64 = 0.005;

function texture(id: i32): Texture {
    return new Texture(id, new Vector(0, 0), 1, 1);
}

const openTexture = texture(OPEN_TEXTURE_ID), closedTexture = texture(CLOSED_TEXTURE_ID);

class DoorFixture {
    constructor(public tileMap: TileMap, public entity: Entity, public door: Door, public material: Material) {}
}

class PlayerFixture {
    constructor(public entity: Entity, public interactor: Interactor, public input: InputState) {}
}

class ToggleCounter extends DoorListener {
    toggles: i32 = 0;

    onToggled(door: Door): void {
        this.toggles++;
    }
}

function doorAcrossCorridor(): DoorFixture {
    const tileMap = new TileMap(chunksFromRows(['#..#', '#DD#', '#..#']));
    const entity = new Entity(EntityKind.DOOR, new Point(2 * TILE_SIZE, 1.5 * TILE_SIZE, 0), new Box(2 * TILE_SIZE, TILE_SIZE));
    const material = entity.addComponent(new Material());
    const door = entity.addComponent(new Door(entity.geometry, material, tileMap));
    const interactable = entity.addComponent(new Interactable());
    interactable.behaviours.openDoor = new DoorInteractionBehaviour().beOpenedBy(door);
    entity.build();
    door.fit([new DoorTile(1, 1), new DoorTile(2, 1)], openTexture, closedTexture, false);
    return new DoorFixture(tileMap, entity, door, material);
}

function player(x: f64, y: f64, input: InputState = new InputState()): PlayerFixture {
    const entity = new Entity(EntityKind.PLAYER, new Point(x, y, 0), new Box(30, 30));
    const interactor = entity.addComponent(new Interactor(input));
    interactor.behaviours.openDoor = new DoorInteractionBehaviour().openDoorsAs(entity);
    entity.build();
    return new PlayerFixture(entity, interactor, input);
}

describe('Door', () => {
    test('writes its tiles and texture to match its state', () => {
        const fixture = doorAcrossCorridor();
        const tileMap = fixture.tileMap, door = fixture.door, material = fixture.material;
        expect(tileMap.tileAt(1, 1)).equal(DOOR);
        expect(tileMap.tileAt(2, 1)).equal(DOOR);
        expect(material.texture === closedTexture).equal(true);
        door.toggle(player(0, 0).entity);
        expect(door.isOpen).equal(true);
        expect(tileMap.tileAt(1, 1)).equal(FLOOR);
        expect(tileMap.tileAt(2, 1)).equal(FLOOR);
        expect(material.texture === openTexture).equal(true);
        expect(fixture.entity.active).equal(true);
    });

    test('announces every toggle', () => {
        const door = doorAcrossCorridor().door;
        const counter = new ToggleCounter();
        door.on(counter);
        door.toggle(player(0, 0).entity);
        door.toggle(player(0, 0).entity);
        expect(counter.toggles).equal(2);
    });

    test('moves the opener out of the doorway, to the side they are on, when closing', () => {
        const fixture = doorAcrossCorridor();
        const door = fixture.door;
        door.toggle(player(0, 0).entity);
        const opener = player(2 * TILE_SIZE, 1.5 * TILE_SIZE + 5).entity;
        door.toggle(opener);
        expect(door.isOpen).equal(false);
        expect(boxesOverlap(opener.geometry, fixture.entity.geometry)).equal(false);
        expect(opener.pos.y).closeTo(2 * TILE_SIZE + 16, CLOSE);
    });
});

describe('Interactor and InteractionSystem', () => {
    test('only wants to interact on the frame the key goes down', () => {
        const fixture = player(0, 0);
        const interactor = fixture.interactor;
        fixture.input.press(InputAction.INTERACT);
        interactor.update(1);
        expect(interactor.wantsToInteract).equal(true);
        interactor.update(1);
        expect(interactor.wantsToInteract).equal(false);
    });

    test('targets the nearest interactable in reach and toggles a door on press', () => {
        const doorFixture = doorAcrossCorridor();
        const doorEntity = doorFixture.entity, door = doorFixture.door;
        const actorFixture = player(2 * TILE_SIZE, 2.6 * TILE_SIZE);
        const interactor = actorFixture.interactor;
        const system = new InteractionSystem();
        system.add(doorEntity);
        system.add(actorFixture.entity);

        system.update(1);
        expect(interactor.target === doorEntity).equal(true);
        expect(door.isOpen).equal(false);

        actorFixture.input.press(InputAction.INTERACT);
        interactor.update(1);
        system.update(1);
        expect(door.isOpen).equal(true);
    });

    test('has no target when nothing is within reach', () => {
        const doorEntity = doorAcrossCorridor().entity;
        const actorFixture = player(20 * TILE_SIZE, 20 * TILE_SIZE);
        const system = new InteractionSystem();
        system.add(doorEntity);
        system.add(actorFixture.entity);
        system.update(1);
        expect(actorFixture.interactor.target).isNull();
    });
});
