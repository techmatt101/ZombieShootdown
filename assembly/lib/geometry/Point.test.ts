import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Point } from './Point';
import { Vector } from './Vector';

const DEFAULT_CLOSENESS: f64 = 0.005;

describe('Point', () => {
    test('faces towards another point', () => {
        expect(new Point(0, 0, 0).faceTowards(new Vector(0, 5)).direction).closeTo(Math.PI / 2, DEFAULT_CLOSENESS);
        expect(new Point(1, 1, 0).faceTowards(new Vector(-1, 1)).direction).closeTo(Math.PI, DEFAULT_CLOSENESS);
    });

    test('moves forwards along its facing direction', () => {
        const point = new Point(0, 0, Math.PI);
        point.trajectFromDirection(4);
        expect(point.x).closeTo(-4, DEFAULT_CLOSENESS);
        expect(point.y).closeTo(0, DEFAULT_CLOSENESS);
    });

    test('rotates around a pivot by its own direction', () => {
        const point = new Point(10, 0, Math.PI / 2).rotateAround(new Vector(0, 0));
        expect(point.x).closeTo(0, DEFAULT_CLOSENESS);
        expect(point.y).closeTo(10, DEFAULT_CLOSENESS);
    });

    test('copies direction with copyPoint but keeps it with copy', () => {
        const point = new Point(0, 0, 1);
        point.copyPoint(new Point(2, 3, 0.5));
        expect([point.x, point.y, point.direction]).equal([2, 3, 0.5]);
        point.copy(new Vector(7, 8));
        expect([point.x, point.y, point.direction]).equal([7, 8, 0.5]);
    });

    test('resets position and direction', () => {
        const point = new Point(5, 5, 2);
        point.reset();
        expect([point.x, point.y, point.direction]).equal([0, 0, 0]);
    });
});
