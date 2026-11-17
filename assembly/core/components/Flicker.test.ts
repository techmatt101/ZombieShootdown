import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Flicker, flickerAt } from './Flicker';
import { Light } from './Light';
import { Vector } from '../../lib/geometry/Vector';

const THREE_DECIMALS: f64 = 0.0005;

describe('flickerAt', () => {
    test('hums close to full brightness, never brighter', () => {
        for (let time: f64 = 0; time < 200; time += 0.37) {
            const brightness = flickerAt(time, 3);
            expect(brightness).lessThanOrEqual(1);
            expect(brightness).greaterThan(0.3);
        }
    });

    test('now and then stutters dimly', () => {
        let lowest: f64 = 1;
        for (let time: f64 = 0; time < 2000; time += 0.1) {
            lowest = Math.min(lowest, flickerAt(time, 3));
        }
        expect(lowest).lessThan(0.5);
    });

    test('flickers differently for each seed', () => {
        expect(flickerAt(5, 1)).not.closeTo(flickerAt(5, 2), THREE_DECIMALS);
    });
});

describe('Flicker', () => {
    test('flickers its light around the brightness it is given', () => {
        const light = new Light(new Vector(0, 0), 700);
        const flicker = new Flicker(light, 2, 4);
        const seen = new Set<i32>();
        for (let i = 0; i < 50; i++) {
            flicker.update(0.3);
            expect(light.intensity).lessThanOrEqual(2);
            expect(light.intensity).greaterThan(0.6);
            seen.add(<i32>Math.round(light.intensity * 100));
        }
        expect(seen.size).greaterThan(5);
    });

    test('starts again from the beginning when reset', () => {
        const light = new Light(new Vector(0, 0), 700);
        const flicker = new Flicker(light, 1);
        const first = light.intensity;
        flicker.update(7);
        flicker.reset();
        expect(light.intensity).equal(first);
    });
});
