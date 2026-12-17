import { Entity } from 'apparatus/sim/core/Entity';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { LightFrameBuilder } from 'apparatus/lighting/sim/LightFrameBuilder';
import { LightFrameRecord } from 'apparatus/lighting/contract/LightFrameRecord';
import { CHUNK_SIZE } from 'apparatus/contract/world/constants';
import { ZsFloorList } from '../../contract/frame/ZsFloorList';
import { ZsHud, ZsHudAt, ZsNearbyDoor } from '../../contract/frame/ZsHud';
import { ZsChunkData } from '../../contract/world/ZsChunkData';
import { ZsGame } from '../ZsGame';
import { ZS_LIGHT_SLOTS, slotsOf } from '../ZsSlots';
import { ZsSpriteBuilder } from './ZsSpriteBuilder';

const HALF_CHUNK : number = f64(CHUNK_SIZE) / 2;

function flag(value : boolean) : number {
    return value ? 1 : 0;
}

function nearbyDoor(player : Entity) : ZsNearbyDoor {
    const interactor = player.components.interactor;
    if (interactor === null) return ZsNearbyDoor.NONE;
    const target = interactor.target;
    if (target === null) return ZsNearbyDoor.NONE;
    const door = target.components.door;
    if (door === null) return ZsNearbyDoor.NONE;
    return door.isOpen ? ZsNearbyDoor.OPEN : ZsNearbyDoor.CLOSED;
}

function activeCount(entities : Entity[]) : i32 {
    let count : i32 = 0;
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].active) count++;
    }
    return count;
}

export class ZsFrameBuilder {
    readonly sprites : ZsSpriteBuilder = new ZsSpriteBuilder();
    readonly lights : LightFrameBuilder = new LightFrameBuilder(ZS_LIGHT_SLOTS);
    readonly floors : ZsFloorList = new ZsFloorList();
    readonly hud : ZsHud = new ZsHud();
    light : LightFrameRecord = new LightFrameRecord();
    private chunkCentre : Vector = new Vector(0, 0);

    build(game : ZsGame) : void {
        this.sprites.build(game.drawOrder.entities, game.camera);
        this.buildFloors(game);
        this.light = this.lights.build(game.lightField, game.entities(), game.masks, game.camera, game.player.pos);
        this.buildHud(game);
    }

    private buildFloors(game : ZsGame) : void {
        const floors = this.floors;
        floors.clear();
        const chunks = game.chunks.chunks();
        const camera = game.camera;
        const centre = this.chunkCentre;
        for (let i = 0; i < chunks.length; i++) {
            const chunk : ZsChunkData = chunks[i];
            centre.x = chunk.cx * f64(CHUNK_SIZE) + HALF_CHUNK;
            centre.y = chunk.cy * f64(CHUNK_SIZE) + HALF_CHUNK;
            if (!camera.isInCurrentView(centre, HALF_CHUNK)) continue;
            floors.add(i32(chunk.cx), i32(chunk.cy));
        }
    }

    private buildHud(game : ZsGame) : void {
        const numbers = this.hud.numbers;
        const player = game.player;
        const health = slotsOf(player).health;
        numbers[ZsHudAt.SCORE] = game.logic.score;
        numbers[ZsHudAt.WAVE] = game.logic.wave;
        numbers[ZsHudAt.HEALTH] = health !== null ? health.value : 0;
        numbers[ZsHudAt.IS_OVER] = flag(game.isOver);
        numbers[ZsHudAt.NEARBY_DOOR] = nearbyDoor(player);
        const pointer = slotsOf(game.pointer).pointer;
        numbers[ZsHudAt.POINTER_SHOWN] = flag(pointer !== null && pointer.isShown);
        numbers[ZsHudAt.POINTER_X] = game.pointer.pos.x;
        numbers[ZsHudAt.POINTER_Y] = game.pointer.pos.y;
        const camera = game.camera;
        numbers[ZsHudAt.CAMERA_X] = camera.pos.x;
        numbers[ZsHudAt.CAMERA_Y] = camera.pos.y;
        numbers[ZsHudAt.ZOOM] = camera.zoom;
        numbers[ZsHudAt.VIEW_LEFT] = camera.view.left;
        numbers[ZsHudAt.VIEW_TOP] = camera.view.top;
        numbers[ZsHudAt.HALF_VIEW_WIDTH] = camera.halfView.x;
        numbers[ZsHudAt.HALF_VIEW_HEIGHT] = camera.halfView.y;
        numbers[ZsHudAt.SCREEN_CENTRE_X] = camera.screenCentre.x;
        numbers[ZsHudAt.SCREEN_CENTRE_Y] = camera.screenCentre.y;
        const target = camera.target;
        numbers[ZsHudAt.HAS_TARGET] = flag(target !== null);
        numbers[ZsHudAt.TARGET_X] = target !== null ? target.x : 0;
        numbers[ZsHudAt.TARGET_Y] = target !== null ? target.y : 0;
        numbers[ZsHudAt.FOCUS_X] = player.pos.x;
        numbers[ZsHudAt.FOCUS_Y] = player.pos.y;
        numbers[ZsHudAt.ENTITY_COUNT] = activeCount(game.entities());
        numbers[ZsHudAt.CHUNK_COUNT] = game.chunks.loadedCount;
        numbers[ZsHudAt.COLLISION_PAIRS] = game.collisionSystem.pairsTested;
        numbers[ZsHudAt.LIGHT_POINTS] = game.lightField.pointCount;
    }
}
