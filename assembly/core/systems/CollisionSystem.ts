import { Entity, isOn } from '../Entity';
import { Collision, CollisionShape } from '../components/Collision';
import { System } from './System';
import { Box } from '../../lib/geometry/Box';
import { Vector } from '../../lib/geometry/Vector';
import { NO_HIT } from '../../lib/geometry/overlap';
import { SpatialHash } from '../../lib/SpatialHash';
import { TILE_SIZE, tileOf } from '../../world/constants';
import { TileMap } from '../../world/TileMap';

const SPATIAL_CELL_SIZE: f64 = 96;
const HALF: f64 = 0.5;

export class CollisionSystem extends System {
    pairsTested: i32 = 0;
    private entities: Entity[] = [];
    private bodies: Entity[] = [];
    private projectiles: Entity[] = [];
    private tileMap: TileMap | null;
    private hash: SpatialHash<Entity> = new SpatialHash<Entity>(SPATIAL_CELL_SIZE);
    private tileBox: Box = new Box(TILE_SIZE, TILE_SIZE);
    private push: Vector = new Vector();
    private sweepFrom: Vector = new Vector();
    private sweepTo: Vector = new Vector();

    constructor(tileMap: TileMap | null = null) {
        super();
        this.tileMap = tileMap;
    }

    add(entity: Entity): void {
        if (entity.components.collision !== null) this.entities.push(entity);
    }

    update(dt: f64): void {
        this.pairsTested = 0;
        this.sortActiveEntities();

        const bodies = this.bodies;
        for (let i = 0; i < bodies.length; i++) {
            const body = unchecked(bodies[i]);
            if (isOn(body, body.components.collision)) this.collideWithNearbyBodies(body);
        }

        const tileMap = this.tileMap;
        if (tileMap !== null) {
            for (let i = 0; i < bodies.length; i++) {
                const body = unchecked(bodies[i]);
                if (isOn(body, body.components.movement)) this.collideWithTiles(body, tileMap);
            }
        }

        const projectiles = this.projectiles;
        for (let i = 0; i < projectiles.length; i++) {
            const projectile = unchecked(projectiles[i]);
            if (isOn(projectile, projectile.components.collision)) this.sweepProjectile(projectile);
        }
    }

    private sortActiveEntities(): void {
        this.hash.clear();
        const entities = this.entities, bodies = this.bodies, projectiles = this.projectiles;
        bodies.length = 0;
        projectiles.length = 0;
        for (let i = 0; i < entities.length; i++) {
            const entity = unchecked(entities[i]);
            const collision = entity.components.collision!;
            if (!isOn(entity, collision)) continue;
            if (collision.shape === CollisionShape.POINT) {
                projectiles.push(entity);
                continue;
            }
            bodies.push(entity);
            const x = collision.pos.x, y = collision.pos.y;
            this.hash.insert(entity, x - collision.halfWidth, y - collision.halfHeight, x + collision.halfWidth, y + collision.halfHeight);
        }
    }

    private collideWithNearbyBodies(entity: Entity): void {
        const collision = entity.components.collision!;
        const x = collision.pos.x, y = collision.pos.y;
        const candidates = this.hash.query(x - collision.halfWidth, y - collision.halfHeight, x + collision.halfWidth, y + collision.halfHeight);
        for (let i = 0; i < candidates.length; i++) {
            const other = unchecked(candidates[i]);
            if (other.id <= entity.id) continue;
            this.collidePair(entity, collision, other);
        }
    }

    private collidePair(entity: Entity, collision: Collision, other: Entity): void {
        const otherCollision = other.components.collision!;
        if (!isOn(entity, collision) || !isOn(other, otherCollision) || !collision.canCollideWith(otherCollision)) return;
        this.pairsTested++;
        const push = this.push;
        if (!collision.separationFrom(otherCollision, push)) return;

        collision.setAsCollided();
        otherCollision.setAsCollided();
        collision.testBehaviours(otherCollision);

        const entityMoves = isOn(entity, entity.components.movement);
        const otherMoves = isOn(other, other.components.movement);
        if (entityMoves && otherMoves) push.scale(HALF);
        if (entityMoves) entity.pos.add(push);
        if (otherMoves) other.pos.sub(push);
    }

    private collideWithTiles(entity: Entity, tileMap: TileMap): void {
        const collision = entity.components.collision!;
        const pos = collision.pos;
        const firstTileX = tileOf(pos.x - collision.halfWidth), lastTileX = tileOf(pos.x + collision.halfWidth);
        const firstTileY = tileOf(pos.y - collision.halfHeight), lastTileY = tileOf(pos.y + collision.halfHeight);
        for (let tileY = firstTileY; tileY <= lastTileY; tileY++) {
            for (let tileX = firstTileX; tileX <= lastTileX; tileX++) {
                if (!tileMap.isSolidTile(tileX, tileY)) continue;
                this.tileBox.pos.set((<f64>tileX + HALF) * TILE_SIZE, (<f64>tileY + HALF) * TILE_SIZE);
                if (collision.separationFromBox(this.tileBox, this.push)) {
                    entity.pos.add(this.push);
                    collision.setAsCollided();
                }
            }
        }
    }

    private sweepProjectile(projectile: Entity): void {
        const collision = projectile.components.collision!;
        const movement = projectile.components.movement;
        const from = this.sweepFrom.copy(movement !== null ? movement.stepStart : projectile.pos);
        const to = this.sweepTo.copy(projectile.pos);

        let nearest = NO_HIT;
        let target: Entity | null = null;
        const candidates = this.hash.query(Math.min(from.x, to.x), Math.min(from.y, to.y), Math.max(from.x, to.x), Math.max(from.y, to.y));
        for (let i = 0; i < candidates.length; i++) {
            const other = unchecked(candidates[i]);
            const otherCollision = other.components.collision!;
            if (!isOn(other, otherCollision) || !collision.canCollideWith(otherCollision)) continue;
            this.pairsTested++;
            const fraction = otherCollision.entryAlong(from, to);
            if (fraction < nearest) {
                nearest = fraction;
                target = other;
            }
        }

        const wallFraction = this.wallEntryAlong(from, to);
        if (target !== null && nearest <= wallFraction) {
            this.placeAlongSweep(projectile, nearest);
            const targetCollision = target.components.collision!;
            collision.setAsCollided();
            targetCollision.setAsCollided();
            collision.testBehaviours(targetCollision);
        } else if (wallFraction !== NO_HIT) {
            this.placeAlongSweep(projectile, wallFraction);
            collision.setAsCollided();
        }
    }

    private wallEntryAlong(from: Vector, to: Vector): f64 {
        const tileMap = this.tileMap;
        if (tileMap === null) return NO_HIT;
        const dx = to.x - from.x, dy = to.y - from.y;
        const length = Math.hypot(dx, dy);
        if (length === 0) return tileMap.isSolidAt(from.x, from.y) ? 0 : NO_HIT;
        const distance = tileMap.raycast(from.x, from.y, dx / length, dy / length, length);
        return distance < length ? distance / length : NO_HIT;
    }

    private placeAlongSweep(projectile: Entity, fraction: f64): void {
        const from = this.sweepFrom, to = this.sweepTo;
        projectile.pos.x = from.x + (to.x - from.x) * fraction;
        projectile.pos.y = from.y + (to.y - from.y) * fraction;
    }
}
