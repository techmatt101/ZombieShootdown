import { Entity, EntityKind } from '../Entity';
import { AI } from '../components/AI';
import { Movement } from '../components/Movement';
import { Collision, CollisionLayer } from '../components/Collision';
import { ShadowCaster } from '../components/ShadowCaster';
import { Material, ZIndexLayer } from '../components/Material';
import { SpriteAnimator } from '../components/SpriteAnimator';
import { Health } from '../components/Health';
import { Damage } from '../components/Damage';
import { DamageCollisionBehaviour } from '../behaviours/DamageCollisionBehaviour';
import { ZombieAI } from '../ai/ZombieAI';
import { AnimationFrame, SpriteAnimationData } from '../animation/SpriteAnimation';
import { VIEW_DISTANCE } from './PlayerFactory';
import { TEXTURE_ZOMBIE, TEXTURE_ZOMBIE_DEATH, TEXTURE_ZOMBIE_EYES } from '../render/textures';
import { Box } from '../../lib/geometry/Box';
import { Circle } from '../../lib/geometry/Circle';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Texture } from '../../lib/Texture';
import { Random } from '../../world/random';

const MIN_CHASE_SPEED: i32 = 14;
const MAX_CHASE_SPEED: i32 = 25;
const BITE_DAMAGE: f64 = 6;
const BITE_COOLDOWN: f64 = 1;
const BODY_RADIUS: f64 = 21;
const ZOMBIE_SIZE: f64 = 48;
const ZOMBIE_HEALTH: f64 = 100;
const ZOMBIE_COLLIDES_WITH: i32 = CollisionLayer.PLAYER | CollisionLayer.ENEMY | CollisionLayer.PROJECTILE | CollisionLayer.PROP;
const ZOMBIE_FRAME_WIDTH: f64 = 28;
const ZOMBIE_FRAME_HEIGHT: f64 = 20;
const ZOMBIE_DRAWN_WIDTH: f64 = 62;
const ZOMBIE_DRAWN_HEIGHT: f64 = 48;

const DEATH_CELL: f64 = 33;
export const DEATH_DRAWN_SIZE: f64 = 73;
export const FALLING_BODY_X: f64 = 1;
const BLOOD_BURST_X: f64 = 32;
const BLOOD_POOL_X: f64 = 64;
const SPREAD_POOL_X: f64 = 111;

function deathFrame(x: f64, shownUntil: f64): AnimationFrame {
    return new AnimationFrame(x, 0, DEATH_CELL, DEATH_CELL, shownUntil);
}

export const DYING: SpriteAnimationData = new SpriteAnimationData(7, [
    deathFrame(FALLING_BODY_X, 1.5),
    deathFrame(BLOOD_BURST_X, 3),
    deathFrame(BLOOD_POOL_X, 6),
    deathFrame(SPREAD_POOL_X, 7),
], true);

const SHAMBLE: SpriteAnimationData = new SpriteAnimationData(4, [
    new AnimationFrame(0, 0, ZOMBIE_FRAME_WIDTH, ZOMBIE_FRAME_HEIGHT, 2),
    new AnimationFrame(0, ZOMBIE_FRAME_HEIGHT, ZOMBIE_FRAME_WIDTH, ZOMBIE_FRAME_HEIGHT, 4),
]);

export function spawnZombie(target: Entity, random: Random): Entity {
    const zombie = new Entity(EntityKind.ZOMBIE, new Point(), new Box(ZOMBIE_SIZE, ZOMBIE_SIZE));

    const chaseSpeed = <f64>random.int(MIN_CHASE_SPEED, MAX_CHASE_SPEED);
    zombie.addComponent(new AI(new ZombieAI(zombie, target, chaseSpeed, VIEW_DISTANCE, random.nextSeed())));
    zombie.addComponent(new Movement(zombie.pos, chaseSpeed, 1));
    const collision = zombie.addComponent(Collision.ofCircle(new Circle(BODY_RADIUS, zombie.pos), CollisionLayer.ENEMY, ZOMBIE_COLLIDES_WITH));
    zombie.addComponent(new ShadowCaster(zombie.pos, BODY_RADIUS));

    const material = zombie.addComponent(new Material());
    const texture = new Texture(TEXTURE_ZOMBIE, new Vector(), ZOMBIE_DRAWN_WIDTH, ZOMBIE_DRAWN_HEIGHT, new Vector(), ZOMBIE_FRAME_WIDTH, ZOMBIE_FRAME_HEIGHT);
    texture.emissive = TEXTURE_ZOMBIE_EYES;
    material.setTexture(texture);
    zombie.addComponent(new SpriteAnimator(material, SHAMBLE));
    material.zIndex = ZIndexLayer.ENEMY;
    material.isHiddenOutOfSight = true;

    const health = zombie.addComponent(new Health(ZOMBIE_HEALTH));
    const damage = zombie.addComponent(new Damage(BITE_DAMAGE, BITE_COOLDOWN));
    collision.behaviours.zombieDamage = new DamageCollisionBehaviour().inflictDamage(damage);
    collision.behaviours.playerDamage = new DamageCollisionBehaviour().acceptDamage(health);

    zombie.build();
    return zombie;
}

export function spawnDeadZombie(): Entity {
    const body = new Entity(EntityKind.DEAD_ZOMBIE, new Point(), new Box(DEATH_DRAWN_SIZE, DEATH_DRAWN_SIZE));
    const material = body.addComponent(new Material());
    material.setTexture(new Texture(TEXTURE_ZOMBIE_DEATH, new Vector(), DEATH_DRAWN_SIZE, DEATH_DRAWN_SIZE, new Vector(FALLING_BODY_X, 0), DEATH_CELL, DEATH_CELL));
    body.addComponent(new SpriteAnimator(material, DYING));
    material.zIndex = ZIndexLayer.BACKGROUND;
    body.build();
    return body;
}
