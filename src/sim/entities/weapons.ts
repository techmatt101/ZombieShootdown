import { Entity } from 'apparatus/sim/core/Entity';
import { Material } from 'apparatus/sim/core/components/Material';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { Collision, CollisionLayer } from 'apparatus/sim/core/components/Collision';
import { Box } from 'apparatus/sim/geometry/Box';
import { Pool } from 'apparatus/sim/util/Pool';
import { Listener, Listener0 } from 'apparatus/sim/util/Signal';
import { Damage } from 'apparatus/combat/sim/Damage';
import { DamageCollisionBehaviour } from 'apparatus/combat/sim/DamageCollisionBehaviour';
import { Light, LightColour } from 'apparatus/lighting/sim/Light';
import { ZsTexture, spriteOf } from '../../contract/sprites/zsSprites';
import { Appearance } from '../components/Appearance';
import { Gun } from '../components/Gun';
import { FlashGlow, MuzzleFlash } from '../components/MuzzleFlash';
import { WeaponHolder } from '../components/WeaponHolder';
import { FOREGROUND_LAYER, ZsHurt, ZsKind, at, zsEntity } from './zsEntity';

const BULLET_LENGTH : number = 8;
const BULLET_WIDTH : number = 5;
const BULLET_SPEED : number = 80;
const BULLET_DAMAGE : number = 30;
const GUN_LENGTH : number = 14;
const GUN_WIDTH : number = 5;
const FLASH_LIGHT_RADIUS : number = 600;
const FLASH_PEAK_BRIGHTNESS : number = 1.5;
const FLASH_LIGHT_GLOW : number = 0.75;
const FLASH_GLOW_SIZE : number = 140;
const FLASH_LIGHT_COLOUR : LightColour = new LightColour(1, 0.92, 0.78);
const FLASH_GLOW_COLOUR : LightColour = new LightColour(1, 0.6, 0.25);
const BULLET_HITS : i32 = CollisionLayer.ENEMY | CollisionLayer.PROP;

class FreeBulletOnHit extends Listener0 {
    private bullet : Entity;

    constructor(bullet : Entity) {
        super();
        this.bullet = bullet;
    }

    hear() : void {
        this.bullet.release();
    }
}

export function spawnBullet() : Entity {
    const bullet = zsEntity(ZsKind.BULLET, at(0, 0), new Box(BULLET_LENGTH, BULLET_WIDTH));
    const material = bullet.addComponent(new Material());
    const collision = bullet.addComponent(Collision.point(bullet.pos, CollisionLayer.PROJECTILE, BULLET_HITS));
    const movement = bullet.addComponent(new Movement(bullet.pos, BULLET_SPEED));
    movement.normalises = true;
    const damage = bullet.addComponent(new Damage(BULLET_DAMAGE));
    collision.behaviours.set(ZsHurt.PLAYER_DAMAGE, new DamageCollisionBehaviour().inflictDamage(damage));
    collision.collided.on(new FreeBulletOnHit(bullet));
    material.zIndex = FOREGROUND_LAYER + 1;
    bullet.build();
    return bullet;
}

export function spawnGun(bulletPool : Pool<Entity>) : Entity {
    const gun = zsEntity(ZsKind.GUN, at(0, 0), new Box(GUN_LENGTH, GUN_WIDTH));
    const material = gun.addComponent(new Material());
    material.zIndex = FOREGROUND_LAYER + 1;
    gun.addComponent(new Gun(gun.pos, bulletPool));
    gun.build();
    return gun;
}

export function giveGun(entity : Entity, gun : Gun) : void {
    entity.addComponent(new WeaponHolder(entity.pos, gun));
    entity.build();
}

class TriggerFlash extends Listener<Gun> {
    private flash : MuzzleFlash;

    constructor(flash : MuzzleFlash) {
        super();
        this.flash = flash;
    }

    hear(gun : Gun) : void {
        this.flash.trigger();
    }
}

export function spawnMuzzleFlash(gun : Gun, holder : Entity) : Entity {
    const flash = zsEntity(ZsKind.MUZZLE_FLASH, at(0, 0), new Box(FLASH_GLOW_SIZE, FLASH_GLOW_SIZE));
    const material = flash.addComponent(new Material());
    material.setSprite(spriteOf(ZsTexture.FLASH_GLOW, 0));
    flash.addComponent(new Appearance(FLASH_GLOW_SIZE, FLASH_GLOW_SIZE).additive());
    material.zIndex = FOREGROUND_LAYER + 2;
    const light = flash.addComponent(new Light(holder.pos, FLASH_LIGHT_RADIUS)
        .brightness(0)
        .coloured(FLASH_LIGHT_COLOUR)
        .glowing(FLASH_LIGHT_GLOW, FLASH_GLOW_COLOUR));
    const muzzleFlash = flash.addComponent(new MuzzleFlash(light, new FlashGlow(flash.pos, material, gun.pos, GUN_LENGTH / 2), FLASH_PEAK_BRIGHTNESS));
    flash.build();
    muzzleFlash.reset();
    gun.fired.on(new TriggerFlash(muzzleFlash));
    return flash;
}
