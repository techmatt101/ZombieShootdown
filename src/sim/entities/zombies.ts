import { Entity } from 'apparatus/sim/core/Entity';
import { AI } from 'apparatus/sim/core/components/AI';
import { Material } from 'apparatus/sim/core/components/Material';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { Collision, CollisionLayer } from 'apparatus/sim/core/components/Collision';
import { Box } from 'apparatus/sim/geometry/Box';
import { Circle } from 'apparatus/sim/geometry/Circle';
import { TileMap } from 'apparatus/sim/world/TileMap';
import { Random } from 'apparatus/contract/math/random';
import { Health } from 'apparatus/combat/sim/Health';
import { Damage } from 'apparatus/combat/sim/Damage';
import { DamageCollisionBehaviour } from 'apparatus/combat/sim/DamageCollisionBehaviour';
import { SpriteAnimator } from 'apparatus/animation/sim/SpriteAnimator';
import { AnimationFrame, SpriteAnimationData } from 'apparatus/animation/sim/SpriteAnimation';
import { ShadowCaster } from 'apparatus/lighting/sim/ShadowCaster';
import { ZsTexture, spriteOf } from '../../contract/sprites/zsSprites';
import { ZsChunkData } from '../../contract/world/ZsChunkData';
import { ZombieAI } from '../ai/ZombieAI';
import { Appearance } from '../components/Appearance';
import { BACKGROUND_LAYER, ENEMY_LAYER, ZsHurt, ZsKind, at, zsEntity } from './zsEntity';
import { VIEW_DISTANCE } from './player';

const MIN_CHASE_SPEED : number = 14;
const MAX_CHASE_SPEED : number = 25;
const BITE_DAMAGE : number = 6;
const BITE_COOLDOWN : number = 1;
const BODY_RADIUS : number = 21;
const ZOMBIE_SIZE : number = 48;
const ZOMBIE_HEALTH : number = 100;
const ZOMBIE_COLLIDES_WITH : i32 = CollisionLayer.PLAYER | CollisionLayer.ENEMY | CollisionLayer.PROJECTILE | CollisionLayer.PROP;
const ZOMBIE_DRAWN_WIDTH : number = 62;
const ZOMBIE_DRAWN_HEIGHT : number = 48;
const TWO_TO_THE_32 : number = 4294967296;

export const DEATH_DRAWN_SIZE : number = 73;

export const DYING : SpriteAnimationData = new SpriteAnimationData(7, [
    new AnimationFrame(spriteOf(ZsTexture.ZOMBIE_DEATH, 0), 1.5),
    new AnimationFrame(spriteOf(ZsTexture.ZOMBIE_DEATH, 1), 3),
    new AnimationFrame(spriteOf(ZsTexture.ZOMBIE_DEATH, 2), 6),
    new AnimationFrame(spriteOf(ZsTexture.ZOMBIE_DEATH, 3), 7),
], true);

const SHAMBLE : SpriteAnimationData = new SpriteAnimationData(4, [
    new AnimationFrame(spriteOf(ZsTexture.ZOMBIE, 0), 2),
    new AnimationFrame(spriteOf(ZsTexture.ZOMBIE, 1), 4),
]);

export function nextSeed(random : Random) : number {
    return Math.floor(random.next() * TWO_TO_THE_32);
}

export function spawnZombie(target : Entity, tileMap : TileMap<ZsChunkData>, random : Random) : Entity {
    const zombie = zsEntity(ZsKind.ZOMBIE, at(0, 0), new Box(ZOMBIE_SIZE, ZOMBIE_SIZE));

    const chaseSpeed = random.int(MIN_CHASE_SPEED, MAX_CHASE_SPEED);
    zombie.addComponent(new AI(new ZombieAI(zombie, target, tileMap, chaseSpeed, VIEW_DISTANCE, nextSeed(random))));
    const movement = zombie.addComponent(new Movement(zombie.pos, chaseSpeed, 1));
    movement.normalises = true;
    const collision = zombie.addComponent(Collision.circle(new Circle(BODY_RADIUS, zombie.pos), CollisionLayer.ENEMY, ZOMBIE_COLLIDES_WITH));
    zombie.addComponent(new ShadowCaster(zombie.pos, BODY_RADIUS));

    const material = zombie.addComponent(new Material());
    material.setSprite(spriteOf(ZsTexture.ZOMBIE, 0));
    zombie.addComponent(new Appearance(ZOMBIE_DRAWN_WIDTH, ZOMBIE_DRAWN_HEIGHT).hiddenOutOfSight().glowingWith(ZsTexture.ZOMBIE_EYES));
    zombie.addComponent(new SpriteAnimator(material, SHAMBLE));
    material.zIndex = ENEMY_LAYER;

    const health = zombie.addComponent(new Health(ZOMBIE_HEALTH));
    const damage = zombie.addComponent(new Damage(BITE_DAMAGE, BITE_COOLDOWN));
    collision.behaviours.set(ZsHurt.ZOMBIE_DAMAGE, new DamageCollisionBehaviour().inflictDamage(damage));
    collision.behaviours.set(ZsHurt.PLAYER_DAMAGE, new DamageCollisionBehaviour().acceptDamage(health));

    zombie.build();
    return zombie;
}

export function spawnDeadZombie() : Entity {
    const body = zsEntity(ZsKind.DEAD_ZOMBIE, at(0, 0), new Box(DEATH_DRAWN_SIZE, DEATH_DRAWN_SIZE));
    const material = body.addComponent(new Material());
    material.setSprite(spriteOf(ZsTexture.ZOMBIE_DEATH, 0));
    body.addComponent(new Appearance(DEATH_DRAWN_SIZE, DEATH_DRAWN_SIZE));
    body.addComponent(new SpriteAnimator(material, DYING));
    material.zIndex = BACKGROUND_LAYER;
    body.build();
    return body;
}
