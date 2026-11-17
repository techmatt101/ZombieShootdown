import { Entity } from '../Entity';
import { Light } from '../components/Light';
import { System } from './System';
import { Camera } from '../../lib/Camera';
import { LightField } from '../../lighting/LightField';

export const MAX_LIGHTS: i32 = 96;

export class LightingSystem extends System {
    private lights: Light[] = [];
    private owners: Entity[] = [];
    private litLights: Light[] = [];
    private receiver: LightField;
    private view: Camera | null;

    constructor(receiver: LightField, view: Camera | null = null) {
        super();
        this.receiver = receiver;
        this.view = view;
    }

    add(entity: Entity): void {
        const light = entity.components.light;
        if (light !== null) {
            this.lights.push(light);
            this.owners.push(entity);
        }
    }

    update(dt: f64): void {
        const lights = this.lights, owners = this.owners, litLights = this.litLights;
        litLights.length = 0;
        for (let i = 0; i < lights.length && litLights.length < MAX_LIGHTS; i++) {
            const light = unchecked(lights[i]);
            if (unchecked(owners[i]).active && light.isLit && this.reachesView(light)) litLights.push(light);
        }
        this.receiver.setLights(litLights);
    }

    private reachesView(light: Light): bool {
        const view = this.view;
        return view === null || view.isInCurrentOrUpcomingView(light.pos, light.radius);
    }
}
