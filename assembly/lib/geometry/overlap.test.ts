import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Box } from './Box';
import { Circle } from './Circle';
import { NO_HIT, boxesOverlap, distanceToBox, segmentBoxEntry, segmentCircleEntry, separateBoxes, separateCircleFromBox, separateCircles } from './overlap';
import { Vector } from './Vector';

const DEFAULT_CLOSENESS: f64 = 0.005;
const TILE_BOX_SIZE: f64 = 42;

function boxAt(x: f64, y: f64, width: f64 = TILE_BOX_SIZE, height: f64 = TILE_BOX_SIZE): Box {
    return new Box(width, height, new Vector(x, y));
}

function circleAt(x: f64, y: f64, radius: f64): Circle {
    return new Circle(radius, new Vector(x, y));
}

function point(x: f64, y: f64): Vector {
    return new Vector(x, y);
}

describe('boxesOverlap', () => {
    test('overlaps boxes that intersect but not ones that only touch edges', () => {
        const box = boxAt(0, 0, 10, 10);
        expect(boxesOverlap(box, boxAt(9, 9, 10, 10))).equal(true);
        expect(boxesOverlap(box, boxAt(10, 0, 10, 10))).equal(false);
        expect(boxesOverlap(box, boxAt(0, 11, 10, 10))).equal(false);
    });
});

describe('separateBoxes', () => {
    test('pushes out along the shallowest axis, away from the other box', () => {
        const push = new Vector(0, 0);
        expect(separateBoxes(boxAt(8, 1, 10, 10), boxAt(0, 0, 10, 10), push)).equal(true);
        expect([push.x, push.y]).equal([2, 0]);
        expect(separateBoxes(boxAt(1, -7, 10, 10), boxAt(0, 0, 10, 10), push)).equal(true);
        expect([push.x, push.y]).equal([0, -3]);
    });

    test('leaves boxes that do not overlap alone', () => {
        expect(separateBoxes(boxAt(20, 0, 10, 10), boxAt(0, 0, 10, 10), new Vector(0, 0))).equal(false);
    });
});

describe('separateCircles', () => {
    test('pushes the first circle straight away from the second by the overlap', () => {
        const push = new Vector(0, 0);
        expect(separateCircles(circleAt(30, 40, 30), circleAt(0, 0, 30), push)).equal(true);
        expect(push.x).closeTo(6, DEFAULT_CLOSENESS);
        expect(push.y).closeTo(8, DEFAULT_CLOSENESS);
    });

    test('leaves circles that only touch alone', () => {
        expect(separateCircles(circleAt(60, 0, 30), circleAt(0, 0, 30), new Vector(0, 0))).equal(false);
    });

    test('still separates circles stacked exactly on top of each other', () => {
        const push = new Vector(0, 0);
        expect(separateCircles(circleAt(5, 5, 10), circleAt(5, 5, 10), push)).equal(true);
        expect(push.length()).closeTo(20, DEFAULT_CLOSENESS);
    });
});

describe('separateCircleFromBox', () => {
    test('pushes straight out of a flat face', () => {
        const push = new Vector(0, 0);
        expect(separateCircleFromBox(circleAt(30, 5, 20), boxAt(0, 0), push)).equal(true);
        expect(push.x).closeTo(11, DEFAULT_CLOSENESS);
        expect(push.y).closeTo(0, DEFAULT_CLOSENESS);
    });

    test('pushes diagonally off a corner, so bodies slide round it', () => {
        const push = new Vector(0, 0);
        expect(separateCircleFromBox(circleAt(30, 30, 20), boxAt(0, 0), push)).equal(true);
        expect(push.x).greaterThan(0);
        expect(push.x).closeTo(push.y, DEFAULT_CLOSENESS);
        expect(Math.hypot(30 + push.x - 21, 30 + push.y - 21)).closeTo(20, DEFAULT_CLOSENESS);
    });

    test('pushes a circle whose centre is inside the box out through the nearest face', () => {
        const push = new Vector(0, 0);
        expect(separateCircleFromBox(circleAt(18, 0, 10), boxAt(0, 0), push)).equal(true);
        expect(push.x).closeTo(13, DEFAULT_CLOSENESS);
        expect(push.y).equal(0);
    });

    test('ignores circles clear of the box', () => {
        expect(separateCircleFromBox(circleAt(50, 50, 10), boxAt(0, 0), new Vector(0, 0))).equal(false);
    });
});

describe('distanceToBox', () => {
    test('measures distance from a point to the nearest edge, zero inside', () => {
        const box = boxAt(0, 0, 10, 20);
        expect(distanceToBox(box, point(2, 3))).equal(0);
        expect(distanceToBox(box, point(8, 0))).equal(3);
        expect(distanceToBox(box, point(8, 14))).equal(5);
    });
});

describe('segmentCircleEntry', () => {
    test('finds how far along the path it first touches the circle', () => {
        expect(segmentCircleEntry(point(0, 0), point(100, 0), circleAt(50, 0, 10))).closeTo(0.4, DEFAULT_CLOSENESS);
    });

    test('reports a hit straight away when the path starts inside', () => {
        expect(segmentCircleEntry(point(50, 0), point(100, 0), circleAt(50, 0, 10))).equal(0);
    });

    test('misses circles off to the side or beyond the end of the path', () => {
        expect(segmentCircleEntry(point(0, 0), point(100, 0), circleAt(50, 30, 10))).equal(NO_HIT);
        expect(segmentCircleEntry(point(0, 0), point(30, 0), circleAt(50, 0, 10))).equal(NO_HIT);
        expect(segmentCircleEntry(point(0, 0), point(0, 0), circleAt(50, 0, 10))).equal(NO_HIT);
    });
});

describe('segmentBoxEntry', () => {
    test('finds how far along the path it enters the box', () => {
        expect(segmentBoxEntry(point(0, 0), point(100, 0), boxAt(50, 0, 20, 20))).closeTo(0.4, DEFAULT_CLOSENESS);
    });

    test('misses boxes the path passes by', () => {
        expect(segmentBoxEntry(point(0, 0), point(100, 0), boxAt(50, 30, 20, 20))).equal(NO_HIT);
        expect(segmentBoxEntry(point(0, 0), point(30, 0), boxAt(50, 0, 20, 20))).equal(NO_HIT);
    });
});
