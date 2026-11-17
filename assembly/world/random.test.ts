import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Random, hashCoords } from './random';

describe('Random', () => {
    test('produces the same stream as the TypeScript generator', () => {
        const random = new Random(1);
        expect(random.next()).equal(0.62707394058816135);
        expect(random.next()).equal(0.0027357211802154779);
        expect(random.next()).equal(0.52744703995995224);
    });

    test('rolls whole numbers inside an inclusive range', () => {
        const random = new Random(42);
        expect(random.int(4, 9)).equal(7);
        expect(random.int(4, 9)).equal(6);
        expect(random.int(4, 9)).equal(9);
        expect(random.int(4, 9)).equal(8);
        expect(random.int(4, 9)).equal(5);
    });

    test('can be reseeded to replay a stream', () => {
        const random = new Random(9);
        const first = random.next();
        random.seed(9);
        expect(random.next()).equal(first);
    });
});

describe('hashCoords', () => {
    test('matches the TypeScript hash, including negative and extreme coordinates', () => {
        expect(hashCoords(1234, 3, 5, -7)).equal(2509356761);
        expect(hashCoords(-1, 0, 2147483647, -2147483648)).equal(3818763339);
    });
});
