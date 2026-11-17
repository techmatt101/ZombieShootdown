import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { SpatialHash } from './SpatialHash';

const RECT_COUNT: i32 = 400;
const SPREAD: f64 = 3000;
const MIN_SIDE: f64 = 10;
const SIDE_RANGE: f64 = 80;
const RANDOM_MODULUS: f64 = 2147483648;

class Rect {
    constructor(public id: i32, public x: f64, public y: f64, public width: f64, public height: f64) {}
}

let randomState: f64 = 42;

function random(): f64 {
    randomState = (randomState * 1103515245 + 12345) % RANDOM_MODULUS;
    return randomState / RANDOM_MODULUS;
}

function overlaps(a: Rect, b: Rect): bool {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function pairKey(a: Rect, b: Rect): string {
    return `${a.id}-${b.id}`;
}

function randomRects(): Rect[] {
    randomState = 42;
    const rects: Rect[] = [];
    for (let id = 0; id < RECT_COUNT; id++) {
        const x = random() * SPREAD - SPREAD / 2;
        const y = random() * SPREAD - SPREAD / 2;
        const width = MIN_SIDE + random() * SIDE_RANGE;
        const height = MIN_SIDE + random() * SIDE_RANGE;
        rects.push(new Rect(id, x, y, width, height));
    }
    return rects;
}

describe('SpatialHash', () => {
    test('finds exactly the overlapping pairs a brute-force search finds', () => {
        const rects = randomRects();
        const hash = new SpatialHash<Rect>(96);
        for (let i = 0; i < rects.length; i++) {
            const rect = rects[i];
            hash.insert(rect, rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
        }

        const found = new Set<string>();
        for (let i = 0; i < rects.length; i++) {
            const rect = rects[i];
            const nearby = hash.query(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
            for (let j = 0; j < nearby.length; j++) {
                const other = nearby[j];
                if (other.id > rect.id && overlaps(rect, other)) found.add(pairKey(rect, other));
            }
        }

        const expected = new Set<string>();
        for (let i = 0; i < rects.length; i++) {
            for (let j = 0; j < rects.length; j++) {
                const a = rects[i], b = rects[j];
                if (b.id > a.id && overlaps(a, b)) expected.add(pairKey(a, b));
            }
        }

        expect(found).equal(expected);
        expect(expected.size).greaterThan(0);
    });

    test('visits each item once per query even when it spans many cells', () => {
        const hash = new SpatialHash<string>(10);
        hash.insert('big', 0, 0, 95, 95);
        const visits = hash.query(0, 0, 100, 100);
        expect(visits).equal(['big']);
    });
});
