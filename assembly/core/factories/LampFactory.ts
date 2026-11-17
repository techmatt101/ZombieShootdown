import { Entity, EntityKind } from '../Entity';
import { Material, ZIndexLayer } from '../components/Material';
import { Light, LightColour } from '../components/Light';
import { Movement } from '../components/Movement';
import { Collision, CollisionLayer } from '../components/Collision';
import { ShadowCaster } from '../components/ShadowCaster';
import { Health, HealthListener } from '../components/Health';
import { Lamp, LampLook } from '../components/Lamp';
import { DamageCollisionBehaviour } from '../behaviours/DamageCollisionBehaviour';
import { LAMP_COLOUR_COUNT, TEXTURE_LAMP_BROKEN, TEXTURE_LAMP_LIT } from '../render/textures';
import { Box } from '../../lib/geometry/Box';
import { Circle } from '../../lib/geometry/Circle';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Texture } from '../../lib/Texture';

export const LAMP_COLOURS: LightColour[] = [
    new LightColour(0.45, 1, 0.3),
    new LightColour(1, 0.12, 0.08),
    new LightColour(0.3, 0.6, 1),
    new LightColour(0.75, 0.3, 1),
    new LightColour(0.2, 1, 0.85),
];

const LAMP_RADIUS: f64 = 340;
const LAMP_GLOW: f64 = 0.3;
const LAMP_BODY_RADIUS: f64 = 11;
const LAMP_TOUGHNESS: f64 = 1;
const LAMP_SIZE: f64 = 28;
const SEED_SCALE: f64 = 1000;
const LAMP_COLLIDES_WITH: i32 = CollisionLayer.PLAYER | CollisionLayer.ENEMY | CollisionLayer.PROJECTILE | CollisionLayer.PROP;

const looks: LampLook[] = [];

export class BreakOnDeath extends HealthListener {
    constructor(private lamp: Lamp) {
        super();
    }

    onDeath(health: Health): void {
        this.lamp.break();
    }
}

export function colourIndexFor(tintRoll: f64, count: i32): i32 {
    return min(<i32>Math.floor(tintRoll * <f64>count), count - 1);
}

function lookFor(colour: i32): LampLook {
    while (looks.length < LAMP_COLOUR_COUNT) {
        const index = looks.length;
        looks.push(new LampLook(lanternTexture(TEXTURE_LAMP_LIT + index), lanternTexture(TEXTURE_LAMP_BROKEN + index)));
    }
    return unchecked(looks[colour]);
}

function lanternTexture(id: i32): Texture {
    return new Texture(id, new Vector(), LAMP_SIZE, LAMP_SIZE);
}

export function spawnLamp(): Entity {
    const lamp = new Entity(EntityKind.LAMP, new Point(), new Box(LAMP_SIZE, LAMP_SIZE));
    const material = lamp.addComponent(new Material());
    material.zIndex = ZIndexLayer.PROP;
    const light = lamp.addComponent(new Light(lamp.pos, LAMP_RADIUS).glowing(LAMP_GLOW, LAMP_COLOURS[0]));
    lamp.addComponent(new Movement(lamp.pos, 0, 1));
    const collision = lamp.addComponent(Collision.ofCircle(new Circle(LAMP_BODY_RADIUS, lamp.pos), CollisionLayer.PROP, LAMP_COLLIDES_WITH));
    lamp.addComponent(new ShadowCaster(lamp.pos, LAMP_BODY_RADIUS));
    const health = lamp.addComponent(new Health(LAMP_TOUGHNESS));
    const control = lamp.addComponent(new Lamp(light, material));
    collision.behaviours.playerDamage = new DamageCollisionBehaviour().acceptDamage(health);
    health.on(new BreakOnDeath(control));
    lamp.build();
    return lamp;
}

export function fitLamp(lamp: Entity, x: f64, y: f64, tintRoll: f64, isBroken: bool): void {
    lamp.pos.set(x, y);
    lamp.components.movement!.clearPath();
    lamp.components.health!.set(isBroken ? 0 : LAMP_TOUGHNESS);
    const colour = colourIndexFor(tintRoll, LAMP_COLOURS.length);
    lamp.components.lamp!.switchOn(lookFor(colour), unchecked(LAMP_COLOURS[colour]), tintRoll * SEED_SCALE, isBroken);
}
