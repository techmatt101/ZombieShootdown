import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { LightingSystem } from './LightingSystem';
import { Light } from '../components/Light';
import { Entity, EntityKind } from '../Entity';
import { Camera } from '../../lib/Camera';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { LightField } from '../../lighting/LightField';
import { chunksFromRows } from '../../testing/worldFixtures';
import { TileMap } from '../../world/TileMap';

const VIEW_HALF_WIDTH: f64 = 600;
const VIEW_HALF_HEIGHT: f64 = 300;

class RecordingLightField extends LightField {
    received: Light[] = [];

    setLights(lights: Light[]): void {
        const received: Light[] = [];
        for (let i = 0; i < lights.length; i++) received.push(lights[i]);
        this.received = received;
    }
}

class Lit {
    constructor(public entity: Entity, public light: Light) {}
}

function lit(intensity: f64): Lit {
    const entity = new Entity(EntityKind.LAMP, new Point(0, 0, 0), new Box(1, 1));
    const light = entity.addComponent(new Light(entity.pos, 100).brightness(intensity));
    entity.build();
    return new Lit(entity, light);
}

function recordingField(): RecordingLightField {
    return new RecordingLightField(new TileMap(chunksFromRows(['.'])));
}

describe('LightingSystem', () => {
    test('hands the lighting only the lights that are currently shining', () => {
        const field = recordingField();
        const system = new LightingSystem(field);
        const on = lit(1), off = lit(0), inactive = lit(1);
        inactive.entity.active = false;
        system.add(on.entity);
        system.add(off.entity);
        system.add(inactive.entity);
        system.add(new Entity(EntityKind.NONE, new Point(0, 0, 0), new Box(1, 1)));
        system.update(1);
        expect(field.received.length).equal(1);
        expect(field.received[0] === on.light).equal(true);

        off.light.intensity = 0.5;
        system.update(1);
        expect(field.received.length).equal(2);
        expect(field.received[0] === on.light).equal(true);
        expect(field.received[1] === off.light).equal(true);
    });

    test('leaves out lights that cannot reach the camera view', () => {
        const field = recordingField();
        const nearby = lit(1), faraway = lit(1);
        faraway.entity.pos.set(5000, 0);
        const view = new Camera(VIEW_HALF_WIDTH, VIEW_HALF_HEIGHT);
        view.pos.set(0, 0);
        const system = new LightingSystem(field, view);
        system.add(nearby.entity);
        system.add(faraway.entity);
        system.update(1);
        expect(field.received.length).equal(1);
        expect(field.received[0] === nearby.light).equal(true);
    });
});
