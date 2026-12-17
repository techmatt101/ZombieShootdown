import { IAI } from 'apparatus/sim/core/ai/IAI';
import { Entity, isOn } from 'apparatus/sim/core/Entity';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { TileMap } from 'apparatus/sim/world/TileMap';
import { Random } from 'apparatus/contract/math/random';
import { TILE_SIZE } from 'apparatus/contract/world/constants';
import { DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import { ZsChunkData } from '../../contract/world/ZsChunkData';

export const FIELD_OF_VIEW_HALF_ANGLE : number = Math.PI / 3;
const COS_FIELD_OF_VIEW_HALF_ANGLE : number = Math.cos(FIELD_OF_VIEW_HALF_ANGLE);
const FULL_TURN : number = Math.PI * 2;
export const WANDER_SPEED : number = 3;
const WANDER_RADIUS : number = TILE_SIZE * 5;
const ARRIVAL_DISTANCE : number = 20;
const MAX_WANDER_TIME : number = 60;
export const MAX_SEARCH_TIME : number = 50;
const DEBUG_VIEW_LENGTH : number = TILE_SIZE * 3;
const DEBUG_MARKER_REACH : number = 8;
export const SEEING_DEBUG_COLOUR : number = 0xff3030;
export const SEARCHING_DEBUG_COLOUR : number = 0xffa020;
export const WANDERING_DEBUG_COLOUR : number = 0x80ff80;

export class ZombieAI implements IAI {
    canSeePlayer : boolean = false;
    isSearching : boolean = false;
    lastSeen : Vector = new Vector(0, 0);
    private zombie : Entity;
    private player : Entity;
    private tileMap : TileMap<ZsChunkData>;
    private random : Random;
    private chaseSpeed : number;
    private sightDistance : number;
    private wanderTarget : Vector = new Vector(0, 0);
    private hasWanderTarget : boolean = false;
    private goalTime : number = 0;

    constructor(zombie : Entity, player : Entity, tileMap : TileMap<ZsChunkData>, chaseSpeed : number, sightDistance : number, seed : number) {
        this.zombie = zombie;
        this.player = player;
        this.tileMap = tileMap;
        this.chaseSpeed = chaseSpeed;
        this.sightDistance = sightDistance;
        this.random = new Random(seed);
    }

    get goalSeconds() : number {
        return this.goalTime;
    }

    set goalSeconds(time : number) {
        this.goalTime = time;
    }

    get wanderPoint() : Vector | null {
        return this.hasWanderTarget ? this.wanderTarget : null;
    }

    think() : void {
        this.canSeePlayer = this.seesPlayer();
        if (this.canSeePlayer) {
            this.lastSeen.copy(this.player.pos);
            this.isSearching = true;
            this.goalTime = 0;
            return;
        }

        if (this.isSearching) {
            if (!this.hasReached(this.lastSeen) && this.goalTime <= MAX_SEARCH_TIME) return;
            this.isSearching = false;
            this.hasWanderTarget = false;
        }

        if (this.needsNewWanderTarget()) {
            this.hasWanderTarget = this.tileMap.randomOpenFloorNearInto(this.zombie.pos, WANDER_RADIUS, this.random, this.wanderTarget);
            this.goalTime = 0;
        }
    }

    update(dt : number) : void {
        const zombie = this.zombie;
        const movement = zombie.components.movement;
        if (movement === null || !isOn(zombie, movement)) return;

        this.goalTime += dt;
        movement.speed = this.canSeePlayer || this.isSearching ? this.chaseSpeed : WANDER_SPEED;
        const target = this.currentTarget();
        if (target === null) {
            movement.direction.reset();
            return;
        }
        zombie.pos.rotateDirection(target);
        movement.direction.copy(target).sub(zombie.pos);
    }

    reset() : void {
        this.canSeePlayer = false;
        this.isSearching = false;
        this.hasWanderTarget = false;
        this.goalTime = 0;
        this.zombie.pos.direction = this.random.next() * FULL_TURN;
    }

    drawDebug(debug : DebugShapeList) : void {
        const pos = this.zombie.pos;
        debug.use(this.canSeePlayer ? SEEING_DEBUG_COLOUR : this.isSearching ? SEARCHING_DEBUG_COLOUR : WANDERING_DEBUG_COLOUR);
        debug.cone(pos.x, pos.y, DEBUG_VIEW_LENGTH, pos.direction - FIELD_OF_VIEW_HALF_ANGLE, pos.direction + FIELD_OF_VIEW_HALF_ANGLE);
        if (!this.isSearching || this.canSeePlayer) return;
        const lastSeen = this.lastSeen;
        debug.line(pos.x, pos.y, lastSeen.x, lastSeen.y);
        debug.line(lastSeen.x - DEBUG_MARKER_REACH, lastSeen.y - DEBUG_MARKER_REACH, lastSeen.x + DEBUG_MARKER_REACH, lastSeen.y + DEBUG_MARKER_REACH);
        debug.line(lastSeen.x + DEBUG_MARKER_REACH, lastSeen.y - DEBUG_MARKER_REACH, lastSeen.x - DEBUG_MARKER_REACH, lastSeen.y + DEBUG_MARKER_REACH);
    }

    private seesPlayer() : boolean {
        const zombie = this.zombie.pos, player = this.player.pos;
        const toPlayerX = player.x - zombie.x, toPlayerY = player.y - zombie.y;
        const distance = Math.hypot(toPlayerX, toPlayerY);
        if (distance > this.sightDistance) return false;
        const distanceAlongFacing = toPlayerX * Math.cos(zombie.direction) + toPlayerY * Math.sin(zombie.direction);
        if (distanceAlongFacing < distance * COS_FIELD_OF_VIEW_HALF_ANGLE) return false;
        return this.tileMap.hasLineOfSight(zombie, player);
    }

    private currentTarget() : Vector | null {
        if (this.canSeePlayer) return this.player.pos;
        if (this.isSearching) return this.lastSeen;
        return this.wanderPoint;
    }

    private hasReached(target : Vector) : boolean {
        return target.distanceTo(this.zombie.pos) < ARRIVAL_DISTANCE;
    }

    private needsNewWanderTarget() : boolean {
        if (!this.hasWanderTarget || this.goalTime > MAX_WANDER_TIME) return true;
        return this.hasReached(this.wanderTarget);
    }
}
