import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Vector } from './Vector';

const DEFAULT_CLOSENESS: f64 = 0.005;

describe('Vector', () => {
    test('adds and subtracts component-wise and chains', () => {
        const vector = new Vector(6, 8).add(new Vector(2, 2)).sub(new Vector(4, 2));
        expect([vector.x, vector.y]).equal([4, 8]);
    });

    test('measures and normalises its length', () => {
        const vector = new Vector(3, 4);
        expect(vector.length()).equal(5);
        vector.normalize();
        expect(vector.x).closeTo(0.6, DEFAULT_CLOSENESS);
        expect(vector.y).closeTo(0.8, DEFAULT_CLOSENESS);
    });

    test('leaves a zero vector untouched when normalising', () => {
        const vector = new Vector(0, 0).normalize();
        expect([vector.x, vector.y]).equal([0, 0]);
    });

    test('moves along an angle with traject', () => {
        const vector = new Vector(0, 0);
        vector.traject(10, Math.PI / 2);
        expect(vector.x).closeTo(0, DEFAULT_CLOSENESS);
        expect(vector.y).closeTo(10, DEFAULT_CLOSENESS);
    });

    test('copies, compares, scales, reverses and resets', () => {
        const vector = new Vector().copy(new Vector(1.5, -2));
        expect(vector.equals(new Vector(1.5, -2))).equal(true);
        expect(vector.equals(new Vector(1.5, 2))).equal(false);
        vector.scale(2).reverse();
        expect([vector.x, vector.y]).equal([-3, 4]);
        expect(new Vector(1, 2).dot(new Vector(3, 4))).equal(11);
        vector.reset();
        expect([vector.x, vector.y]).equal([0, 0]);
    });
});
