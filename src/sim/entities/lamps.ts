import { Entity } from 'apparatus/sim/core/Entity';
import { Material } from 'apparatus/sim/core/components/Material';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { Collision, CollisionLayer } from 'apparatus/sim/core/components/Collision';
import { Box } from 'apparatus/sim/geometry/Box';
import { Circle } from 'apparatus/sim/geometry/Circle';
import { Listener } from 'apparatus/sim/util/Signal';
import { Health } from 'apparatus/combat/sim/Health';
import { DamageCollisionBehaviour } from 'apparatus/combat/sim/DamageCollisionBehaviour';
import { Light, LightColour, LightCone } from 'apparatus/lighting/sim/Light';
import { ShadowCaster } from 'apparatus/lighting/sim/ShadowCaster';
import { LAMP_COLOUR_COUNT, WALL_LIGHT_COLOUR_COUNT, ZsTexture, spriteOf } from '../../contract/sprites/zsSprites';
import { Appearance } from '../components/Appearance';
import { Lamp, LampLook } from '../components/Lamp';
import { slotsOf } from '../ZsSlots';
import { PROP_LAYER, ZsHurt, ZsKind, at, zsEntity } from './zsEntity';
import { remainderOf } from 'apparatus/contract/math/remainder';

export const LAMP_COLOURS : LightColour[] = [
    new LightColour(0.45, 1, 0.3),
    new LightColour(1, 0.12, 0.08),
    new LightColour(0.3, 0.6, 1),
    new LightColour(0.75, 0.3, 1),
    new LightColour(0.2, 1, 0.85),
];

export const WALL_LIGHT_COLOURS : LightColour[] = [
    new LightColour(1, 0.62, 0.3),
    new LightColour(1, 0.8, 0.55),
    new LightColour(0.7, 0.85, 0.45),
    new LightColour(0.55, 0.7, 1),
];

const LAMP_RADIUS : number = 340;
const LAMP_GLOW : number = 0.3;
const LAMP_BODY_RADIUS : number = 11;
export const LAMP_TOUGHNESS : number = 1;
const LAMP_SIZE : number = 28;
const SEED_SCALE : number = 1000;
const LAMP_COLLIDES_WITH : i32 = CollisionLayer.PLAYER | CollisionLayer.ENEMY | CollisionLayer.PROJECTILE | CollisionLayer.PROP;

const WALL_LIGHT_RADIUS : number = 190;
const WALL_LIGHT_BRIGHTNESS : number = 0.55;
const WALL_LIGHT_FADE : number = 1.6;
const WALL_LIGHT_HALF_ANGLE : number = 1.35;
const WALL_LIGHT_SOFT_EDGE : number = 0.7;
export const WALL_LIGHT_TOUGHNESS : number = 1;
const SCONCE_BODY_RADIUS : number = 7;
const SCONCE_WIDTH : number = 16;
const SCONCE_HEIGHT : number = 12;

function looksFrom(lit : i32, broken : i32, count : i32) : LampLook[] {
    const looks : LampLook[] = [];
    for (let i = 0; i < count; i++) looks.push(new LampLook(spriteOf(lit + i, 0), spriteOf(broken + i, 0)));
    return looks;
}

const LAMP_LOOKS : LampLook[] = looksFrom(ZsTexture.LAMP_LIT, ZsTexture.LAMP_BROKEN, LAMP_COLOUR_COUNT);
const WALL_LIGHT_LOOKS : LampLook[] = looksFrom(ZsTexture.WALL_LIGHT_LIT, ZsTexture.WALL_LIGHT_BROKEN, WALL_LIGHT_COLOUR_COUNT);

export class BreakOnDeath extends Listener<Health> {
    private lamp : Lamp;

    constructor(lamp : Lamp) {
        super();
        this.lamp = lamp;
    }

    hear(health : Health) : void {
        this.lamp.break();
    }
}

export function colourIndexFor(tintRoll : number, count : i32) : i32 {
    return i32(Math.min(Math.floor(tintRoll * count), count - 1));
}

export function spawnLamp() : Entity {
    const lamp = zsEntity(ZsKind.LAMP, at(0, 0), new Box(LAMP_SIZE, LAMP_SIZE));
    const material = lamp.addComponent(new Material());
    lamp.addComponent(new Appearance(LAMP_SIZE, LAMP_SIZE));
    material.zIndex = PROP_LAYER;
    const light = lamp.addComponent(new Light(lamp.pos, LAMP_RADIUS).glowing(LAMP_GLOW, LAMP_COLOURS[0]));
    const movement = lamp.addComponent(new Movement(lamp.pos, 0, 1));
    movement.normalises = true;
    const collision = lamp.addComponent(Collision.circle(new Circle(LAMP_BODY_RADIUS, lamp.pos), CollisionLayer.PROP, LAMP_COLLIDES_WITH));
    lamp.addComponent(new ShadowCaster(lamp.pos, LAMP_BODY_RADIUS));
    const health = lamp.addComponent(new Health(LAMP_TOUGHNESS));
    const control = lamp.addComponent(new Lamp(light, material));
    collision.behaviours.set(ZsHurt.PLAYER_DAMAGE, new DamageCollisionBehaviour().acceptDamage(health));
    health.died.on(new BreakOnDeath(control));
    lamp.build();
    return lamp;
}

export function fitLamp(lamp : Entity, x : number, y : number, tintRoll : number, isBroken : boolean) : void {
    lamp.pos.set(x, y);
    lamp.components.movement!.clearPath();
    const slots = slotsOf(lamp);
    slots.health!.set(isBroken ? 0 : LAMP_TOUGHNESS);
    const colour = colourIndexFor(tintRoll, LAMP_COLOURS.length);
    slots.lamp!.switchOn(LAMP_LOOKS[colour], LAMP_COLOURS[colour], tintRoll * SEED_SCALE, isBroken);
}

export function spawnWallLight() : Entity {
    const wallLight = zsEntity(ZsKind.WALL_LIGHT, at(0, 0), new Box(SCONCE_WIDTH, SCONCE_HEIGHT));
    const material = wallLight.addComponent(new Material());
    wallLight.addComponent(new Appearance(SCONCE_WIDTH, SCONCE_HEIGHT));
    material.zIndex = PROP_LAYER;
    const light = wallLight.addComponent(new Light(wallLight.pos, WALL_LIGHT_RADIUS)
        .brightness(WALL_LIGHT_BRIGHTNESS)
        .fading(WALL_LIGHT_FADE)
        .shining(new LightCone(wallLight.pos, WALL_LIGHT_HALF_ANGLE, WALL_LIGHT_SOFT_EDGE)));
    const collision = wallLight.addComponent(Collision.circle(new Circle(SCONCE_BODY_RADIUS, wallLight.pos), CollisionLayer.PROP, CollisionLayer.PROJECTILE));
    const health = wallLight.addComponent(new Health(WALL_LIGHT_TOUGHNESS));
    const control = wallLight.addComponent(new Lamp(light, material, WALL_LIGHT_BRIGHTNESS));
    collision.behaviours.set(ZsHurt.PLAYER_DAMAGE, new DamageCollisionBehaviour().acceptDamage(health));
    health.died.on(new BreakOnDeath(control));
    wallLight.build();
    return wallLight;
}

export function fitWallLight(wallLight : Entity, x : number, y : number, facing : number, tintRoll : number, isBroken : boolean) : void {
    wallLight.pos.set(x, y);
    wallLight.pos.direction = facing;
    const slots = slotsOf(wallLight);
    slots.health!.set(isBroken ? 0 : WALL_LIGHT_TOUGHNESS);
    const colour = colourIndexFor(tintRoll, WALL_LIGHT_COLOURS.length);
    slots.lamp!.switchOn(WALL_LIGHT_LOOKS[colour], WALL_LIGHT_COLOURS[colour], remainderOf(x + y, SEED_SCALE), isBroken);
}
