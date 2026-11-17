import { Entity, EntityKind } from '../Entity';
import { Material, ZIndexLayer } from '../components/Material';
import { Light, LightColour, LightCone } from '../components/Light';
import { Collision, CollisionLayer } from '../components/Collision';
import { Health } from '../components/Health';
import { Lamp, LampLook } from '../components/Lamp';
import { DamageCollisionBehaviour } from '../behaviours/DamageCollisionBehaviour';
import { BreakOnDeath, colourIndexFor } from './LampFactory';
import { TEXTURE_WALL_LIGHT_BROKEN, TEXTURE_WALL_LIGHT_LIT, WALL_LIGHT_COLOUR_COUNT } from '../render/textures';
import { Box } from '../../lib/geometry/Box';
import { Circle } from '../../lib/geometry/Circle';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Texture } from '../../lib/Texture';

export const WALL_LIGHT_COLOURS: LightColour[] = [
    new LightColour(1, 0.62, 0.3),
    new LightColour(1, 0.8, 0.55),
    new LightColour(0.7, 0.85, 0.45),
    new LightColour(0.55, 0.7, 1),
];

const WALL_LIGHT_RADIUS: f64 = 190;
const WALL_LIGHT_BRIGHTNESS: f64 = 0.55;
const WALL_LIGHT_FADE: f64 = 1.6;
const WALL_LIGHT_HALF_ANGLE: f64 = 1.35;
const WALL_LIGHT_SOFT_EDGE: f64 = 0.7;
const WALL_LIGHT_TOUGHNESS: f64 = 1;
const SCONCE_BODY_RADIUS: f64 = 7;
const SCONCE_WIDTH: f64 = 16;
const SCONCE_HEIGHT: f64 = 12;
const SEED_SCALE: f64 = 1000;

const looks: LampLook[] = [];

function lookFor(colour: i32): LampLook {
    while (looks.length < WALL_LIGHT_COLOUR_COUNT) {
        const index = looks.length;
        looks.push(new LampLook(sconceTexture(TEXTURE_WALL_LIGHT_LIT + index), sconceTexture(TEXTURE_WALL_LIGHT_BROKEN + index)));
    }
    return unchecked(looks[colour]);
}

function sconceTexture(id: i32): Texture {
    return new Texture(id, new Vector(), SCONCE_WIDTH, SCONCE_HEIGHT);
}

export function spawnWallLight(): Entity {
    const wallLight = new Entity(EntityKind.WALL_LIGHT, new Point(), new Box(SCONCE_WIDTH, SCONCE_HEIGHT));
    const material = wallLight.addComponent(new Material());
    material.zIndex = ZIndexLayer.PROP;
    const light = wallLight.addComponent(new Light(wallLight.pos, WALL_LIGHT_RADIUS)
        .brightness(WALL_LIGHT_BRIGHTNESS)
        .fading(WALL_LIGHT_FADE)
        .shining(new LightCone(wallLight.pos, WALL_LIGHT_HALF_ANGLE, WALL_LIGHT_SOFT_EDGE)));
    const collision = wallLight.addComponent(Collision.ofCircle(new Circle(SCONCE_BODY_RADIUS, wallLight.pos), CollisionLayer.PROP, CollisionLayer.PROJECTILE));
    const health = wallLight.addComponent(new Health(WALL_LIGHT_TOUGHNESS));
    const control = wallLight.addComponent(new Lamp(light, material, WALL_LIGHT_BRIGHTNESS));
    collision.behaviours.playerDamage = new DamageCollisionBehaviour().acceptDamage(health);
    health.on(new BreakOnDeath(control));
    wallLight.build();
    return wallLight;
}

export function fitWallLight(wallLight: Entity, x: f64, y: f64, facing: f64, tintRoll: f64, isBroken: bool): void {
    wallLight.pos.set(x, y);
    wallLight.pos.direction = facing;
    wallLight.components.health!.set(isBroken ? 0 : WALL_LIGHT_TOUGHNESS);
    const colour = colourIndexFor(tintRoll, WALL_LIGHT_COLOURS.length);
    wallLight.components.lamp!.switchOn(lookFor(colour), unchecked(WALL_LIGHT_COLOURS[colour]), (x + y) % SEED_SCALE, isBroken);
}
