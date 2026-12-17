import { describe, expect, it } from 'vitest';
import { Random, hashCoords4 } from 'apparatus/contract/math/random';
import { ChunkEdge } from 'apparatus/contract/world/chunk';
import { CHUNK_TILES } from 'apparatus/contract/world/constants';
import { HORIZONTAL_EDGE, VERTICAL_EDGE } from 'apparatus/mapgen/sim/chunkGraph';
import { EdgeOpeningRule, edgeRandom, isHorizontalEdge, rollEdgeOpening, sharedEdgeOf } from './sharedEdges';

const SEED = 1234;
const ROLLS = 500;
const ALWAYS = 1;
const NEVER = 0;

function rule(chance : number) : EdgeOpeningRule {
    const made = new EdgeOpeningRule();
    made.chance = chance;
    made.minWidth = 2;
    made.maxWidth = 3;
    made.margin = 3;
    return made;
}

describe('sharedEdgeOf', () => {
    it('names the edge between two chunks the same from either side', () => {
        expect(sharedEdgeOf(ChunkEdge.BOTTOM, 4, -2)).toEqual(sharedEdgeOf(ChunkEdge.TOP, 4, -1));
        expect(sharedEdgeOf(ChunkEdge.RIGHT, -3, 7)).toEqual(sharedEdgeOf(ChunkEdge.LEFT, -2, 7));
    });

    it('runs top and bottom edges horizontally, left and right ones vertically', () => {
        expect(sharedEdgeOf(ChunkEdge.TOP, 0, 0).orientation).toBe(HORIZONTAL_EDGE);
        expect(isHorizontalEdge(sharedEdgeOf(ChunkEdge.BOTTOM, 0, 0))).toBe(true);
        expect(sharedEdgeOf(ChunkEdge.LEFT, 0, 0).orientation).toBe(VERTICAL_EDGE);
        expect(isHorizontalEdge(sharedEdgeOf(ChunkEdge.RIGHT, 0, 0))).toBe(false);
    });
});

describe('edgeRandom', () => {
    it('rolls the stream hashed from the seed, the orientation and the edge', () => {
        const edge = sharedEdgeOf(ChunkEdge.BOTTOM, 5, -7);
        const expected = new Random(hashCoords4(SEED, HORIZONTAL_EDGE, 5, -6));
        expect(edgeRandom(SEED, edge).next()).toBe(expected.next());
    });
});

describe('rollEdgeOpening', () => {
    it('opens a gap of the rule\'s width, kept off the corners by its margin', () => {
        for (let i = 0; i < ROLLS; i++) {
            const opening = rollEdgeOpening(new Random(i), rule(ALWAYS), false)!;
            expect(opening.width).toBeGreaterThanOrEqual(2);
            expect(opening.width).toBeLessThanOrEqual(3);
            expect(opening.start).toBeGreaterThanOrEqual(3);
            expect(opening.start + opening.width).toBeLessThanOrEqual(CHUNK_TILES - 3);
            expect(opening.along).toBeNull();
        }
    });

    it('stays shut when the roll fails, unless the edge must open', () => {
        expect(rollEdgeOpening(new Random(SEED), rule(NEVER), false)).toBeNull();
        expect(rollEdgeOpening(new Random(SEED), rule(NEVER), true)).not.toBeNull();
    });

    it('draws nothing more from a shut edge', () => {
        const random = new Random(SEED);
        const untouched = new Random(SEED);
        rollEdgeOpening(random, rule(NEVER), false);
        untouched.next();
        expect(random.next()).toBe(untouched.next());
    });
});
