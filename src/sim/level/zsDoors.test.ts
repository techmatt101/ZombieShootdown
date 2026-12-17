import { describe, expect, it } from 'vitest';
import { Entity } from 'apparatus/sim/core/Entity';
import { Interactor } from 'apparatus/sim/core/components/Interactor';
import { ChunkDoor } from 'apparatus/contract/world/chunk';
import { InteractionSystem } from 'apparatus/sim/core/systems/InteractionSystem';
import { DoorSpawner } from 'apparatus/sim/doors/DoorSpawner';
import type { Door } from 'apparatus/sim/doors/Door';
import { Box } from 'apparatus/sim/geometry/Box';
import { boxesOverlap } from 'apparatus/sim/geometry/overlap';
import { Point } from 'apparatus/sim/geometry/Point';
import { InputState } from 'apparatus/sim/input/InputState';
import { Listener0 } from 'apparatus/sim/util/Signal';
import type { TileMap } from 'apparatus/sim/world/TileMap';
import { TILE_SIZE } from 'apparatus/contract/world/constants';
import { TileType } from 'apparatus/contract/world/TileType';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS, ZsAction } from '../../contract/input/ZsAction';
import { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import { DOOR_SIDE_TOP, doorTexture, spriteOf } from '../../contract/sprites/zsSprites';
import type { ZsChunkData } from '../../contract/world/ZsChunkData';
import { spawnPlayer } from '../entities/player';
import { ZsKind, zsEntity } from '../entities/zsEntity';
import { chunksFromRows, generatedChunk, levelOn } from '../testing/zsFixtures';
import { slotsOf } from '../ZsSlots';
import { ZS_DOORS, zsDoorOptions } from './zsDoors';

const CLOSE_DIGITS = 2;
const OPENER_SIZE = 30;
const CORRIDOR = ['#..#', '#DD#', '#..#'];

interface DoorFixture {
    tileMap : TileMap<ZsChunkData>;
    entity : Entity;
    door : Door;
}

class ToggleCounter extends Listener0 {
    toggles = 0;

    hear() : void {
        this.toggles++;
    }
}

function doorAcrossCorridor() : DoorFixture {
    const fixture = levelOn(chunksFromRows(CORRIDOR));
    new DoorSpawner<ZsChunkData>(fixture.level, [], ZS_DOORS, zsDoorOptions());
    const entities = fixture.level.getEntities();
    for (let i = 0; i < entities.length; i++) {
        const door = entities[i].components.door;
        if (door !== null && entities[i].active) return { tileMap: fixture.tileMap, entity: entities[i], door };
    }
    throw new Error('no door hung across the corridor');
}

function opener(x : number, y : number) : Entity {
    const entity = zsEntity(ZsKind.PLAYER, new Point(x, y, 0), new Box(OPENER_SIZE, OPENER_SIZE));
    entity.addComponent(new Interactor());
    entity.build();
    return entity;
}

function playerAt(x : number, y : number, input : InputState) : Entity {
    const player = spawnPlayer(input);
    player.pos.set(x, y);
    return player;
}

function chunkWithDoor(cx : number) : ZsChunkData {
    const chunk = generatedChunk(3, cx, 0);
    const doorway = new ChunkDoor();
    doorway.x = 5;
    doorway.y = 0;
    doorway.width = 2;
    doorway.isHorizontal = true;
    chunk.doors = [doorway];
    return chunk;
}

function doorsIn(entities : Entity[], onlyActive : boolean) : Entity[] {
    const doors : Entity[] = [];
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].components.door !== null && (!onlyActive || entities[i].active)) doors.push(entities[i]);
    }
    return doors;
}

function pressInteract(input : InputState) : void {
    const frame = new ZsInputFrame();
    frame.hold(ZsAction.INTERACT, true);
    input.take(frame);
}

describe('Door', () => {
    it('writes its tiles and sprite to match its state', () => {
        const fixture = doorAcrossCorridor();
        const tileMap = fixture.tileMap, door = fixture.door;
        const material = fixture.entity.components.material!;
        expect(tileMap.tileAt(1, 1)).toBe(TileType.DOOR);
        expect(tileMap.tileAt(2, 1)).toBe(TileType.DOOR);
        expect(material.sprite).toBe(spriteOf(doorTexture(DOOR_SIDE_TOP, 2, false), 0));
        door.toggle(opener(0, 0));
        expect(door.isOpen).toBe(true);
        expect(tileMap.tileAt(1, 1)).toBe(TileType.FLOOR);
        expect(tileMap.tileAt(2, 1)).toBe(TileType.FLOOR);
        expect(material.sprite).toBe(spriteOf(doorTexture(DOOR_SIDE_TOP, 2, true), 0));
        expect(fixture.entity.active).toBe(true);
    });

    it('announces every toggle', () => {
        const door = doorAcrossCorridor().door;
        const counter = new ToggleCounter();
        door.toggled.on(counter);
        door.toggle(opener(0, 0));
        door.toggle(opener(0, 0));
        expect(counter.toggles).toBe(2);
    });

    it('moves the opener out of the doorway, to the side they are on, when closing', () => {
        const fixture = doorAcrossCorridor();
        const door = fixture.door;
        door.toggle(opener(0, 0));
        const closer = opener(2 * TILE_SIZE, 1.5 * TILE_SIZE + 5);
        door.toggle(closer);
        expect(door.isOpen).toBe(false);
        expect(boxesOverlap(closer.geometry, fixture.entity.geometry)).toBe(false);
        expect(closer.pos.y).toBeCloseTo(2 * TILE_SIZE + 16, CLOSE_DIGITS);
    });
});

describe('InteractKey and InteractionSystem', () => {
    it('only wants to interact on the frame the key goes down', () => {
        const input = new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS);
        const player = playerAt(0, 0, input);
        const interactor = player.components.interactor!;
        const interactKey = slotsOf(player).interactKey!;
        pressInteract(input);
        interactKey.update(1);
        expect(interactor.wantsToInteract).toBe(true);
        interactKey.update(1);
        expect(interactor.wantsToInteract).toBe(false);
    });

    it('targets the nearest interactable in reach and toggles a door on press', () => {
        const doorFixture = doorAcrossCorridor();
        const doorEntity = doorFixture.entity, door = doorFixture.door;
        const input = new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS);
        const actor = playerAt(2 * TILE_SIZE, 2.6 * TILE_SIZE, input);
        const interactor = actor.components.interactor!;
        const system = new InteractionSystem();
        system.add(doorEntity);
        system.add(actor);

        system.update(1);
        expect(interactor.target === doorEntity).toBe(true);
        expect(door.isOpen).toBe(false);

        pressInteract(input);
        slotsOf(actor).interactKey!.update(1);
        system.update(1);
        expect(door.isOpen).toBe(true);
    });

    it('has no target when nothing is within reach', () => {
        const doorEntity = doorAcrossCorridor().entity;
        const actor = playerAt(20 * TILE_SIZE, 20 * TILE_SIZE, new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS));
        const system = new InteractionSystem();
        system.add(doorEntity);
        system.add(actor);
        system.update(1);
        expect(actor.components.interactor!.target).toBeNull();
    });
});

describe('DoorSpawner with ZS doors', () => {
    it('places a door entity for every doorway in loaded chunks and removes them on unload', () => {
        const fixture = levelOn();
        new DoorSpawner<ZsChunkData>(fixture.level, [], ZS_DOORS, zsDoorOptions());
        fixture.load(chunkWithDoor(0));
        fixture.load(chunkWithDoor(1));
        expect(doorsIn(fixture.level.getEntities(), true).length).toBe(2);
        fixture.unload(0, 0);
        expect(doorsIn(fixture.level.getEntities(), true).length).toBe(1);
    });

    it('reuses door entities from its pool', () => {
        const fixture = levelOn();
        new DoorSpawner<ZsChunkData>(fixture.level, [], ZS_DOORS, zsDoorOptions());
        fixture.load(chunkWithDoor(0));
        fixture.unload(0, 0);
        fixture.load(chunkWithDoor(5));
        expect(doorsIn(fixture.level.getEntities(), false).length).toBe(1);
    });

    it('remembers which doors were left open when a chunk is reloaded', () => {
        const fixture = levelOn();
        const tileMap = fixture.tileMap;
        new DoorSpawner<ZsChunkData>(fixture.level, [], ZS_DOORS, zsDoorOptions());
        fixture.load(chunkWithDoor(0));
        const player = playerAt(-1000, -1000, new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS));
        doorsIn(fixture.level.getEntities(), true)[0].components.door!.toggle(player);
        expect(tileMap.tileAt(5, 0)).toBe(TileType.FLOOR);

        fixture.unload(0, 0);
        fixture.load(chunkWithDoor(0));
        expect(doorsIn(fixture.level.getEntities(), true)[0].components.door!.isOpen).toBe(true);
        expect(tileMap.tileAt(5, 0)).toBe(TileType.FLOOR);
    });
});
