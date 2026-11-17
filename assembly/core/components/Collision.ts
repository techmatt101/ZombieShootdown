import { Component, ComponentDirectory } from '../Entity';
import { DebugColour, DebugShapes } from '../render/DebugShapes';
import { CollisionBehaviourList } from '../behaviours/BehaviourLists';
import { Box } from '../../lib/geometry/Box';
import { Circle } from '../../lib/geometry/Circle';
import { Vector } from '../../lib/geometry/Vector';
import { NO_HIT, segmentBoxEntry, segmentCircleEntry, separateBoxes, separateCircleFromBox, separateCircles } from '../../lib/geometry/overlap';

export enum CollisionLayer {
    DEFAULT = 1,
    PLAYER = 2,
    ENEMY = 4,
    PROJECTILE = 8,
    PROP = 16,
}

export enum CollisionShape {
    BOX,
    CIRCLE,
    POINT,
}

export const COLLIDES_WITH_EVERYTHING: i32 = 0xffff;
const POINT_MARKER_SIZE: f64 = 3;

export abstract class CollisionListener {
    abstract onCollide(collision: Collision): void;
}

export class Collision extends Component {
    behaviours: CollisionBehaviourList = new CollisionBehaviourList();
    layer: i32;
    mask: i32;
    shape: CollisionShape;
    pos: Vector;
    box: Box | null = null;
    circle: Circle | null = null;
    isTouching: bool = false;
    private listeners: CollisionListener[] = [];

    static ofCircle(circle: Circle, layer: i32 = CollisionLayer.DEFAULT, mask: i32 = COLLIDES_WITH_EVERYTHING): Collision {
        const collision = new Collision(CollisionShape.CIRCLE, circle.pos, layer, mask);
        collision.circle = circle;
        return collision;
    }

    static ofBox(box: Box, layer: i32 = CollisionLayer.DEFAULT, mask: i32 = COLLIDES_WITH_EVERYTHING): Collision {
        const collision = new Collision(CollisionShape.BOX, box.pos, layer, mask);
        collision.box = box;
        return collision;
    }

    static ofPoint(pos: Vector, layer: i32 = CollisionLayer.DEFAULT, mask: i32 = COLLIDES_WITH_EVERYTHING): Collision {
        return new Collision(CollisionShape.POINT, pos, layer, mask);
    }

    constructor(shape: CollisionShape, pos: Vector, layer: i32 = CollisionLayer.DEFAULT, mask: i32 = COLLIDES_WITH_EVERYTHING) {
        super();
        this.shape = shape;
        this.pos = pos;
        this.layer = layer;
        this.mask = mask;
    }

    get radius(): f64 {
        const circle = this.circle;
        return circle !== null ? circle.radius : 0;
    }

    get halfWidth(): f64 {
        const box = this.box;
        return box !== null ? box.width / 2 : this.radius;
    }

    get halfHeight(): f64 {
        const box = this.box;
        return box !== null ? box.height / 2 : this.radius;
    }

    on(listener: CollisionListener): void {
        this.listeners.push(listener);
    }

    canCollideWith(other: Collision): bool {
        return (this.mask & other.layer) !== 0 && (other.mask & this.layer) !== 0;
    }

    setAsCollided(): void {
        this.isTouching = true;
        const listeners = this.listeners;
        for (let i = 0; i < listeners.length; i++) {
            unchecked(listeners[i]).onCollide(this);
        }
    }

    separationFrom(other: Collision, push: Vector): bool {
        const otherBox = other.box, otherCircle = other.circle;
        if (otherBox !== null) return this.separationFromBox(otherBox, push);
        if (otherCircle === null) return false;
        const circle = this.circle, box = this.box;
        if (circle !== null) return separateCircles(circle, otherCircle, push);
        if (box === null || !separateCircleFromBox(otherCircle, box, push)) return false;
        push.reverse();
        return true;
    }

    separationFromBox(other: Box, push: Vector): bool {
        const circle = this.circle, box = this.box;
        if (circle !== null) return separateCircleFromBox(circle, other, push);
        if (box !== null) return separateBoxes(box, other, push);
        return false;
    }

    entryAlong(from: Vector, to: Vector): f64 {
        const circle = this.circle, box = this.box;
        if (circle !== null) return segmentCircleEntry(from, to, circle);
        if (box !== null) return segmentBoxEntry(from, to, box);
        return NO_HIT;
    }

    testBehaviours(other: Collision): void {
        this.behaviours.testAgainst(other.behaviours);
    }

    update(dt: f64): void {
        this.isTouching = false;
    }

    reset(): void {
        this.isTouching = false;
    }

    drawDebug(debug: DebugShapes): void {
        debug.use(this.isTouching ? DebugColour.TOUCHING : DebugColour.UNTOUCHED);
        const circle = this.circle, box = this.box;
        if (circle !== null) {
            debug.circle(this.pos.x, this.pos.y, circle.radius);
        } else if (box !== null) {
            debug.rect(box.left, box.top, box.width, box.height);
        } else {
            debug.rect(this.pos.x - POINT_MARKER_SIZE, this.pos.y - POINT_MARKER_SIZE, POINT_MARKER_SIZE * 2, POINT_MARKER_SIZE * 2);
        }
    }

    build(components: ComponentDirectory): void {
        components.collision = this;
    }
}
