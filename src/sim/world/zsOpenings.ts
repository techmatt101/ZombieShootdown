import { ChunkDoor, ChunkEdge, ChunkOpenings, EdgeOpening } from 'apparatus/contract/world/chunk';
import { EdgeOpeningRule, SharedEdge, edgeRandom, isHorizontalEdge, rollEdgeOpening, sharedEdgeOf } from 'apparatus/mapgen/sim/sharedEdges';

const OPENING_CHANCE : number = 0.75;
const DOOR_CHANCE : number = 0.6;
const MIN_OPENING_WIDTH : number = 2;
const MAX_OPENING_WIDTH : number = 3;
const EDGE_MARGIN : number = 3;
const SPAWN_CHUNK : number = 0;
const NEXT_CHUNK : number = 1;

export class ZsOpenings {
    openings : ChunkOpenings = new ChunkOpenings();
    hasDoor : boolean[] = [false, false, false, false];
}

function openingRule() : EdgeOpeningRule {
    const rule = new EdgeOpeningRule();
    rule.chance = OPENING_CHANCE;
    rule.minWidth = MIN_OPENING_WIDTH;
    rule.maxWidth = MAX_OPENING_WIDTH;
    rule.margin = EDGE_MARGIN;
    return rule;
}

function isSpawnChunkEdge(edge : SharedEdge) : boolean {
    return isHorizontalEdge(edge)
        ? edge.cx === SPAWN_CHUNK && (edge.cy === SPAWN_CHUNK || edge.cy === NEXT_CHUNK)
        : edge.cy === SPAWN_CHUNK && (edge.cx === SPAWN_CHUNK || edge.cx === NEXT_CHUNK);
}

function placeOpening(into : ZsOpenings, side : ChunkEdge, rule : EdgeOpeningRule, seed : i32, cx : number, cy : number) : EdgeOpening | null {
    const edge = sharedEdgeOf(side, cx, cy);
    const random = edgeRandom(seed, edge);
    const opening = rollEdgeOpening(random, rule, isSpawnChunkEdge(edge));
    into.hasDoor[side] = opening !== null && random.next() < DOOR_CHANCE;
    return opening;
}

export function zsOpenings(seed : i32, cx : number, cy : number) : ZsOpenings {
    const rule = openingRule();
    const placed = new ZsOpenings();
    placed.openings.top = placeOpening(placed, ChunkEdge.TOP, rule, seed, cx, cy);
    placed.openings.bottom = placeOpening(placed, ChunkEdge.BOTTOM, rule, seed, cx, cy);
    placed.openings.left = placeOpening(placed, ChunkEdge.LEFT, rule, seed, cx, cy);
    placed.openings.right = placeOpening(placed, ChunkEdge.RIGHT, rule, seed, cx, cy);
    return placed;
}

function doorIn(opening : EdgeOpening, isHorizontal : boolean) : ChunkDoor {
    const door = new ChunkDoor();
    door.x = isHorizontal ? opening.start : 0;
    door.y = isHorizontal ? 0 : opening.start;
    door.width = opening.width;
    door.isHorizontal = isHorizontal;
    return door;
}

export function ownedDoors(placed : ZsOpenings) : ChunkDoor[] {
    const doors : ChunkDoor[] = [];
    const top = placed.openings.top;
    if (top !== null && placed.hasDoor[ChunkEdge.TOP]) doors.push(doorIn(top, true));
    const left = placed.openings.left;
    if (left !== null && placed.hasDoor[ChunkEdge.LEFT]) doors.push(doorIn(left, false));
    return doors;
}
