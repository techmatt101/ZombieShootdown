import { Entity, isOn } from '../Entity';
import { Brain } from './Brain';
import { DebugColour, DebugShapes } from '../render/DebugShapes';
import { Vector } from '../../lib/geometry/Vector';
import { Random } from '../../world/random';
import { TILE_SIZE } from '../../world/constants';
import { TileMap } from '../../world/TileMap';

export const FIELD_OF_VIEW_HALF_ANGLE: f64 = Math.PI / 3;
const COS_FIELD_OF_VIEW_HALF_ANGLE: f64 = Math.cos(FIELD_OF_VIEW_HALF_ANGLE);
const FULL_TURN: f64 = Math.PI * 2;
export const WANDER_SPEED: f64 = 3;
const WANDER_RADIUS: f64 = TILE_SIZE * 5;
const ARRIVAL_DISTANCE: f64 = 20;
const MAX_WANDER_TIME: f64 = 60;
export const MAX_SEARCH_TIME: f64 = 50;
const DEBUG_VIEW_LENGTH: f64 = TILE_SIZE * 3;
const DEBUG_MARKER_SIZE: f64 = 8;

export class ZombieAI extends Brain {
    canSeePlayer: bool = false;
    isSearching: bool = false;
    lastSeen: Vector = new Vector();
    private zombie: Entity;
    private player: Entity;
    private random: Random;
    private chaseSpeed: f64;
    private sightDistance: f64;
    private wanderTarget: Vector = new Vector();
    private hasWanderTarget: bool = false;
    private goalTime: f64 = 0;

    constructor(zombie: Entity, player: Entity, chaseSpeed: f64, sightDistance: f64, seed: u32) {
        super();
        this.zombie = zombie;
        this.player = player;
        this.chaseSpeed = chaseSpeed;
        this.sightDistance = sightDistance;
        this.random = new Random(seed);
    }

    get goalSeconds(): f64 {
        return this.goalTime;
    }

    set goalSeconds(time: f64) {
        this.goalTime = time;
    }

    get wanderPoint(): Vector | null {
        return this.hasWanderTarget ? this.wanderTarget : null;
    }

    think(tileMap: TileMap): void {
        this.canSeePlayer = this.seesPlayer(tileMap);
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
            this.hasWanderTarget = tileMap.randomOpenFloorNear(this.zombie.pos, WANDER_RADIUS, this.random, this.wanderTarget);
            this.goalTime = 0;
        }
    }

    update(dt: f64): void {
        const zombie = this.zombie;
        const movement = zombie.components.movement;
        if (!isOn(zombie, movement)) return;

        this.goalTime += dt;
        const target = this.currentTarget();
        movement!.speed = this.canSeePlayer || this.isSearching ? this.chaseSpeed : WANDER_SPEED;
        if (target === null) {
            movement!.direction.reset();
            return;
        }
        zombie.pos.faceTowards(target);
        movement!.direction.copy(target).sub(zombie.pos);
    }

    reset(): void {
        this.canSeePlayer = false;
        this.isSearching = false;
        this.hasWanderTarget = false;
        this.goalTime = 0;
        this.zombie.pos.direction = this.random.next() * FULL_TURN;
    }

    drawDebug(debug: DebugShapes): void {
        const pos = this.zombie.pos;
        debug.use(this.canSeePlayer ? DebugColour.SEEING : this.isSearching ? DebugColour.SEARCHING : DebugColour.WANDERING);
        debug.cone(pos.x, pos.y, DEBUG_VIEW_LENGTH, pos.direction - FIELD_OF_VIEW_HALF_ANGLE, pos.direction + FIELD_OF_VIEW_HALF_ANGLE);
        if (this.isSearching && !this.canSeePlayer) {
            const lastSeen = this.lastSeen;
            debug.line(pos.x, pos.y, lastSeen.x, lastSeen.y);
            debug.line(lastSeen.x - DEBUG_MARKER_SIZE, lastSeen.y - DEBUG_MARKER_SIZE, lastSeen.x + DEBUG_MARKER_SIZE, lastSeen.y + DEBUG_MARKER_SIZE);
            debug.line(lastSeen.x + DEBUG_MARKER_SIZE, lastSeen.y - DEBUG_MARKER_SIZE, lastSeen.x - DEBUG_MARKER_SIZE, lastSeen.y + DEBUG_MARKER_SIZE);
        }
    }

    private seesPlayer(tileMap: TileMap): bool {
        const zombie = this.zombie.pos, player = this.player.pos;
        const toPlayerX = player.x - zombie.x, toPlayerY = player.y - zombie.y;
        const distance = Math.hypot(toPlayerX, toPlayerY);
        if (distance > this.sightDistance) return false;
        const distanceAlongFacing = toPlayerX * Math.cos(zombie.direction) + toPlayerY * Math.sin(zombie.direction);
        if (distanceAlongFacing < distance * COS_FIELD_OF_VIEW_HALF_ANGLE) return false;
        return tileMap.hasLineOfSight(zombie, player);
    }

    private currentTarget(): Vector | null {
        if (this.canSeePlayer) return this.player.pos;
        if (this.isSearching) return this.lastSeen;
        return this.wanderPoint;
    }

    private hasReached(target: Vector): bool {
        return target.distanceTo(this.zombie.pos) < ARRIVAL_DISTANCE;
    }

    private needsNewWanderTarget(): bool {
        if (!this.hasWanderTarget || this.goalTime > MAX_WANDER_TIME) return true;
        return this.hasReached(this.wanderTarget);
    }
}
