import { Light, LitArea } from '../core/components/Light';
import { TileMap } from '../world/TileMap';
import { LightArc, computeVisibilityPolygon } from './visibility';
import { MapMemory } from './MapMemory';
import { Polygon } from './Polygon';
import { DebugColour, DebugShapes } from '../core/render/DebugShapes';

const MIN_LIGHT_MOVEMENT: f64 = 0.5;
const MIN_AIM_TURN: f64 = 0.01;
const RAY_DEBUG_ALPHA: f32 = 0.2;
const POINT_DEBUG_SIZE: f64 = 4;

export class LightField {
    lights: Light[] = [];
    version: i32 = 0;
    private tileMap: TileMap;
    private memory: MapMemory | null;
    private arc: LightArc = new LightArc();
    private visible: Polygon = new Polygon();

    constructor(tileMap: TileMap, memory: MapMemory | null = null) {
        this.tileMap = tileMap;
        this.memory = memory;
    }

    setLights(lights: Light[]): void {
        this.lights = lights;
    }

    update(dt: f64): void {
        const lights = this.lights;
        for (let i = 0; i < lights.length; i++) {
            this.refreshLitArea(unchecked(lights[i]));
        }
    }

    get pointCount(): i32 {
        let points = 0;
        const lights = this.lights;
        for (let i = 0; i < lights.length; i++) {
            points += unchecked(lights[i]).litArea.polygon.pointCount;
        }
        return points;
    }

    drawDebug(debug: DebugShapes): void {
        const lights = this.lights;
        for (let i = 0; i < lights.length; i++) {
            const light = unchecked(lights[i]);
            const area = light.litArea;
            const points = area.polygon.points, floats = area.polygon.floats;
            if (floats < 2) continue;
            const colour = light.isSight ? DebugColour.SIGHT : DebugColour.LIGHT;
            debug.use(colour, RAY_DEBUG_ALPHA);
            for (let p = 0; p < floats; p += 2) {
                debug.line(area.x, area.y, unchecked(points[p]), unchecked(points[p + 1]));
            }
            debug.use(colour);
            for (let p = 0; p < floats; p += 2) {
                const next = p + 2 === floats ? 0 : p + 2;
                debug.line(unchecked(points[p]), unchecked(points[p + 1]), unchecked(points[next]), unchecked(points[next + 1]));
                debug.marker(unchecked(points[p]), unchecked(points[p + 1]), POINT_DEBUG_SIZE);
            }
        }
    }

    private arcOf(light: Light, direction: f64): LightArc | null {
        const cone = light.cone;
        if (cone === null) return null;
        this.arc.direction = direction;
        this.arc.halfAngle = cone.halfAngle;
        return this.arc;
    }

    private refreshLitArea(light: Light): void {
        const x = light.pos.x, y = light.pos.y;
        const cone = light.cone;
        const direction = cone !== null ? cone.aim.direction : 0;
        const area: LitArea = light.litArea;
        const tileMapVersion = this.tileMap.version;
        const isCurrent = area.tileMapVersion === tileMapVersion
            && area.radius === light.radius
            && Math.hypot(x - area.x, y - area.y) <= MIN_LIGHT_MOVEMENT
            && Math.abs(direction - area.direction) <= MIN_AIM_TURN;
        if (isCurrent) return;
        computeVisibilityPolygon(this.tileMap, x, y, light.radius, this.arcOf(light, direction), this.visible);
        area.polygon.copy(this.visible);
        area.x = x;
        area.y = y;
        area.direction = direction;
        area.radius = light.radius;
        area.tileMapVersion = tileMapVersion;
        this.version++;
        const memory = this.memory;
        if (light.isSight && memory !== null) memory.reveal(area.polygon);
    }
}
