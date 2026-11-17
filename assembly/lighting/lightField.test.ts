import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { LightField } from './LightField';
import { MapMemory } from './MapMemory';
import { Polygon } from './Polygon';
import { LightArc, computeVisibilityPolygon } from './visibility';
import { Light, LightCone } from '../core/components/Light';
import { DebugColour, DebugShape, DebugShapes, FLOATS_PER_SHAPE } from '../core/render/DebugShapes';
import { Point } from '../lib/geometry/Point';
import { Vector } from '../lib/geometry/Vector';
import { chunksFromRows } from '../testing/worldFixtures';
import { ChunkStreamer } from '../world/ChunkStreamer';
import { WALL } from '../world/constants';
import { TileMap } from '../world/TileMap';

const NEVER_COMPUTED: i32 = -1;
const RAY_ALPHA: f32 = 0.2;
const OPAQUE: f32 = 1;
const SHAPE_KIND: i32 = 0;
const SHAPE_COLOUR: i32 = 1;
const SHAPE_ALPHA: i32 = 2;
const SHAPE_FROM_X: i32 = 3;
const SHAPE_FROM_Y: i32 = 4;

class RevealCountingMemory extends MapMemory {
    revealed: Polygon[] = [];

    constructor(chunks: ChunkStreamer) {
        super(chunks);
    }

    reveal(polygon: Polygon): void {
        const copy = new Polygon();
        copy.copy(polygon);
        this.revealed.push(copy);
    }
}

function singleRowMap(): TileMap {
    return new TileMap(chunksFromRows(['....']));
}

function floatsOf(polygon: Polygon): f32[] {
    const floats: f32[] = [];
    for (let i = 0; i < polygon.floats; i++) floats.push(polygon.points[i]);
    return floats;
}

function visibleFloats(tileMap: TileMap, x: f64, y: f64, radius: f64, arc: LightArc | null): f32[] {
    return floatsOf(computeVisibilityPolygon(tileMap, x, y, radius, arc, new Polygon()));
}

function lightsOf(first: Light, second: Light): Light[] {
    const lights: Light[] = [];
    lights.push(first);
    lights.push(second);
    return lights;
}

function shapeValue(debug: DebugShapes, shape: i32, field: i32): f32 {
    return debug.data[shape * FLOATS_PER_SHAPE + field];
}

function countShapes(debug: DebugShapes, kind: DebugShape): i32 {
    let count = 0;
    for (let i = 0; i < debug.count; i++) {
        if (<i32>shapeValue(debug, i, SHAPE_KIND) === kind) count++;
    }
    return count;
}

function countLinesFrom(debug: DebugShapes, x: f32, y: f32): i32 {
    let count = 0;
    for (let i = 0; i < debug.count; i++) {
        if (<i32>shapeValue(debug, i, SHAPE_KIND) !== DebugShape.LINE) continue;
        if (shapeValue(debug, i, SHAPE_FROM_X) === x && shapeValue(debug, i, SHAPE_FROM_Y) === y) count++;
    }
    return count;
}

function strokeRuns(debug: DebugShapes, colours: i32[], alphas: f32[]): void {
    for (let i = 0; i < debug.count; i++) {
        const colour = <i32>shapeValue(debug, i, SHAPE_COLOUR), alpha = shapeValue(debug, i, SHAPE_ALPHA);
        const last = colours.length - 1;
        if (last >= 0 && colours[last] === colour && alphas[last] === alpha) continue;
        colours.push(colour);
        alphas.push(alpha);
    }
}

describe('LightField', () => {
    test('recomputes each light only when that light moves or the tiles change', () => {
        const tileMap = new TileMap(chunksFromRows(['....', '....']));
        const field = new LightField(tileMap);
        const playerLight = new Light(new Vector(10, 10), 900);
        const flashLight = new Light(new Vector(50, 50), 650);
        field.setLights(lightsOf(playerLight, flashLight));

        field.update(1);
        field.update(1);
        expect(field.version).equal(2);

        playerLight.pos.x += 0.2;
        field.update(1);
        expect(field.version).equal(2);
        expect(playerLight.litArea.x).equal(10);

        playerLight.pos.x += 5;
        field.update(1);
        expect(field.version).equal(3);
        expect(playerLight.litArea.x).closeTo(15.2, 1e-9);

        tileMap.setTile(1, 1, WALL);
        field.update(1);
        expect(field.version).equal(5);
        expect(playerLight.litArea.tileMapVersion).equal(tileMap.version);
        expect(flashLight.litArea.tileMapVersion).equal(tileMap.version);
    });

    test('changes version only when a lit area is recomputed', () => {
        const field = new LightField(singleRowMap());
        const light = new Light(new Vector(10, 10), 900);
        const lights: Light[] = [light];
        field.setLights(lights);
        field.update(1);
        const afterFirst = field.version;
        field.update(1);
        expect(field.version).equal(afterFirst);
        light.pos.x += 5;
        field.update(1);
        expect(field.version).greaterThan(afterFirst);
    });

    test('keeps the area each light reaches, around where it was computed', () => {
        const tileMap = singleRowMap();
        const field = new LightField(tileMap);
        const light = new Light(new Vector(10, 12), 900);
        const lights: Light[] = [light];
        field.setLights(lights);
        expect(light.litArea.tileMapVersion).equal(NEVER_COMPUTED);
        expect(light.litArea.polygon.floats).equal(0);
        field.update(1);
        const area = light.litArea;
        expect(area.x).equal(10);
        expect(area.y).equal(12);
        expect(area.radius).equal(900);
        expect(area.tileMapVersion).equal(tileMap.version);
        expect(floatsOf(area.polygon)).equal(visibleFloats(tileMap, 10, 12, 900, null));
    });

    test('reveals the remembered map with what the player sees, only when their view changes', () => {
        const chunks = chunksFromRows(['....']);
        const tileMap = new TileMap(chunks);
        const memory = new RevealCountingMemory(chunks);
        const field = new LightField(tileMap, memory);
        const eyes = new Light(new Vector(10, 10), 900).asSight();
        field.setLights(lightsOf(eyes, new Light(new Vector(50, 50), 650)));
        field.update(1);
        field.update(1);
        expect(memory.revealed.length).equal(1);
        expect(floatsOf(memory.revealed[0])).equal(visibleFloats(tileMap, 10, 10, 900, null));
        eyes.pos.x += 5;
        field.update(1);
        expect(memory.revealed.length).equal(2);
    });

    test('counts the points of every lit area, for the perf overlay', () => {
        const tileMap = singleRowMap();
        const field = new LightField(tileMap);
        field.setLights(lightsOf(new Light(new Vector(0, 0), 900), new Light(new Vector(5, 5), 600)));
        expect(field.pointCount).equal(0);
        field.update(1);
        const expected = visibleFloats(tileMap, 0, 0, 900, null).length / 2 + visibleFloats(tileMap, 5, 5, 600, null).length / 2;
        expect(expected).greaterThan(0);
        expect(field.pointCount).equal(expected);
    });

    test('draws each lit area for debugging: its rays, its outline and its points, coloured by whether it is sight', () => {
        const field = new LightField(singleRowMap());
        const eyes = new Light(new Vector(0, 0), 900).asSight();
        const lamp = new Light(new Vector(5, 5), 600);
        field.setLights(lightsOf(eyes, lamp));
        field.update(1);
        const debug = new DebugShapes();
        field.drawDebug(debug);

        const colours: i32[] = [];
        const alphas: f32[] = [];
        strokeRuns(debug, colours, alphas);
        const expectedColours: i32[] = [DebugColour.SIGHT, DebugColour.SIGHT, DebugColour.LIGHT, DebugColour.LIGHT];
        const expectedAlphas: f32[] = [RAY_ALPHA, OPAQUE, RAY_ALPHA, OPAQUE];
        expect(colours).equal(expectedColours);
        expect(alphas).equal(expectedAlphas);
        expect(countShapes(debug, DebugShape.MARKER)).equal(field.pointCount);
        expect(countShapes(debug, DebugShape.LINE)).equal(field.pointCount * 2);
        expect(countLinesFrom(debug, 5, 5)).equal(lamp.litArea.polygon.pointCount);
    });

    test('recomputes a cone of light when it is aimed somewhere else, passing its arc along', () => {
        const tileMap = singleRowMap();
        const field = new LightField(tileMap);
        const facing = new Point(10, 10, 0);
        const torch = new Light(new Vector(10, 10), 700).shining(new LightCone(facing, 0.4));
        const lights: Light[] = [torch];
        field.setLights(lights);
        field.update(1);
        expect(field.version).equal(1);
        expect(torch.litArea.direction).equal(0);
        expect(floatsOf(torch.litArea.polygon)).equal(visibleFloats(tileMap, 10, 10, 700, new LightArc(0, 0.4)));
        facing.direction = 0.005;
        field.update(1);
        expect(field.version).equal(1);
        facing.direction = 1;
        field.update(1);
        expect(field.version).equal(2);
        expect(torch.litArea.direction).equal(1);
        expect(floatsOf(torch.litArea.polygon)).equal(visibleFloats(tileMap, 10, 10, 700, new LightArc(1, 0.4)));
    });

    test('lights all the way round when a light has no cone', () => {
        const tileMap = singleRowMap();
        const field = new LightField(tileMap);
        const light = new Light(new Vector(10, 10), 500);
        const lights: Light[] = [light];
        field.setLights(lights);
        field.update(1);
        expect(floatsOf(light.litArea.polygon)).equal(visibleFloats(tileMap, 10, 10, 500, null));
    });
});
