import { Random, hashCoords4 } from 'apparatus/contract/math/random';
import { ChunkEdge, EdgeOpening } from 'apparatus/contract/world/chunk';
import { CHUNK_TILES } from 'apparatus/contract/world/constants';
import { HORIZONTAL_EDGE, VERTICAL_EDGE } from 'apparatus/mapgen/sim/chunkGraph';

export class SharedEdge {
    orientation : number = 0;
    cx : number = 0;
    cy : number = 0;
}

export class EdgeOpeningRule {
    chance : number = 0;
    minWidth : number = 0;
    maxWidth : number = 0;
    margin : number = 0;
}

export function sharedEdgeOf(edge : ChunkEdge, cx : number, cy : number) : SharedEdge {
    const shared = new SharedEdge();
    shared.orientation = edge === ChunkEdge.TOP || edge === ChunkEdge.BOTTOM ? HORIZONTAL_EDGE : VERTICAL_EDGE;
    shared.cx = edge === ChunkEdge.RIGHT ? cx + 1 : cx;
    shared.cy = edge === ChunkEdge.BOTTOM ? cy + 1 : cy;
    return shared;
}

export function isHorizontalEdge(edge : SharedEdge) : boolean {
    return edge.orientation === HORIZONTAL_EDGE;
}

export function edgeRandom(seed : i32, edge : SharedEdge) : Random {
    return new Random(hashCoords4(seed, i32(edge.orientation), i32(edge.cx), i32(edge.cy)));
}

export function rollEdgeOpening(random : Random, rule : EdgeOpeningRule, mustOpen : boolean) : EdgeOpening | null {
    const isOpen = random.next() < rule.chance;
    if (!isOpen && !mustOpen) return null;
    const opening = new EdgeOpening();
    opening.width = random.int(rule.minWidth, rule.maxWidth);
    opening.start = random.int(rule.margin, CHUNK_TILES - rule.margin - opening.width);
    return opening;
}
