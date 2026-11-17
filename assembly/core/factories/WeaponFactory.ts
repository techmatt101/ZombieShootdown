import { Entity, EntityKind } from '../Entity';
import { Material, ZIndexLayer } from '../components/Material';
import { Collision, CollisionLayer, CollisionListener } from '../components/Collision';
import { Movement } from '../components/Movement';
import { Damage } from '../components/Damage';
import { Light, LightColour } from '../components/Light';
import { FlashGlow, MuzzleFlash } from '../components/MuzzleFlash';
import { Gun, WeaponListener } from '../components/Gun';
import { WeaponHolder } from '../components/WeaponHolder';
import { DamageCollisionBehaviour } from '../behaviours/DamageCollisionBehaviour';
import { TEXTURE_FLASH_GLOW } from '../render/textures';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Pool } from '../../lib/Pool';
import { Texture } from '../../lib/Texture';

const BULLET_LENGTH: f64 = 8;
const BULLET_WIDTH: f64 = 5;
const BULLET_SPEED: f64 = 80;
const BULLET_DAMAGE: f64 = 30;
const GUN_LENGTH: f64 = 14;
const GUN_WIDTH: f64 = 5;
const FLASH_LIGHT_RADIUS: f64 = 600;
const FLASH_PEAK_BRIGHTNESS: f64 = 1.5;
const FLASH_LIGHT_GLOW: f64 = 0.75;
const FLASH_GLOW_SIZE: f64 = 140;
const FLASH_LIGHT_COLOUR: LightColour = new LightColour(1, 0.92, 0.78);
const FLASH_GLOW_COLOUR: LightColour = new LightColour(1, 0.6, 0.25);

class FreeBulletOnHit extends CollisionListener {
    constructor(private bullet: Entity) {
        super();
    }

    onCollide(collision: Collision): void {
        this.bullet.release();
    }
}

export function spawnBullet(): Entity {
    const bullet = new Entity(EntityKind.BULLET, new Point(), new Box(BULLET_LENGTH, BULLET_WIDTH));
    const material = bullet.addComponent(new Material());
    const collision = bullet.addComponent(Collision.ofPoint(bullet.pos, CollisionLayer.PROJECTILE, CollisionLayer.ENEMY | CollisionLayer.PROP));
    bullet.addComponent(new Movement(bullet.pos, BULLET_SPEED));
    const damage = bullet.addComponent(new Damage(BULLET_DAMAGE));
    collision.behaviours.playerDamage = new DamageCollisionBehaviour().inflictDamage(damage);
    collision.on(new FreeBulletOnHit(bullet));
    material.zIndex = ZIndexLayer.FOREGROUND + 1;
    bullet.build();
    return bullet;
}

export function spawnGun(bulletPool: Pool<Entity>): Entity {
    const gun = new Entity(EntityKind.GUN, new Point(), new Box(GUN_LENGTH, GUN_WIDTH));
    const material = gun.addComponent(new Material());
    material.zIndex = ZIndexLayer.FOREGROUND + 1;
    gun.addComponent(new Gun(gun.pos, bulletPool));
    gun.build();
    return gun;
}

export function giveGun(entity: Entity, gun: Gun): void {
    entity.addComponent(new WeaponHolder(entity.pos, gun));
    entity.build();
}

class TriggerFlash extends WeaponListener {
    constructor(private flash: MuzzleFlash) {
        super();
    }

    onFired(gun: Gun): void {
        this.flash.trigger();
    }
}

export function spawnMuzzleFlash(gun: Gun, holder: Entity): Entity {
    const flash = new Entity(EntityKind.MUZZLE_FLASH, new Point(), new Box(FLASH_GLOW_SIZE, FLASH_GLOW_SIZE));
    const material = flash.addComponent(new Material());
    material.setTexture(new Texture(TEXTURE_FLASH_GLOW, new Vector(), FLASH_GLOW_SIZE, FLASH_GLOW_SIZE));
    material.zIndex = ZIndexLayer.FOREGROUND + 2;
    material.isAdditive = true;
    const light = flash.addComponent(new Light(holder.pos, FLASH_LIGHT_RADIUS)
        .brightness(0)
        .coloured(FLASH_LIGHT_COLOUR)
        .glowing(FLASH_LIGHT_GLOW, FLASH_GLOW_COLOUR));
    const muzzleFlash = flash.addComponent(new MuzzleFlash(light, new FlashGlow(flash.pos, material, gun.pos, GUN_LENGTH / 2), FLASH_PEAK_BRIGHTNESS));
    flash.build();
    muzzleFlash.reset();
    gun.on(new TriggerFlash(muzzleFlash));
    return flash;
}
