import { describe, expect, it } from 'vitest';
import { Entity, isOn } from 'apparatus/sim/core/Entity';
import { CollisionLayer } from 'apparatus/sim/core/components/Collision';
import { fitDoor, spawnDoor } from 'apparatus/sim/doors/DoorFactory';
import { Point } from 'apparatus/sim/geometry/Point';
import { InputState } from 'apparatus/sim/input/InputState';
import { Pool, PoolFactory } from 'apparatus/sim/util/Pool';
import { TileMap } from 'apparatus/sim/world/TileMap';
import { Random } from 'apparatus/contract/math/random';
import { ChunkDoor } from 'apparatus/contract/world/chunk';
import { TILE_SIZE } from 'apparatus/contract/world/constants';
import { TileType } from 'apparatus/contract/world/TileType';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS } from '../../contract/input/ZsAction';
import { DOOR_SIDE_LEFT, DOOR_SIDE_TOP, PlayerFrame, ZOMBIE_DEATH_FRAMES, ZsTexture, doorTexture, frameOfSprite, spriteOf, textureOfSprite } from '../../contract/sprites/zsSprites';
import { ZsChunkData } from '../../contract/world/ZsChunkData';
import { Gun } from '../components/Gun';
import { ZS_DOORS } from '../level/zsDoors';
import { chunksFromRows } from '../testing/zsFixtures';
import { slotsOf } from '../ZsSlots';
import { animateFiring, spawnPlayer, spawnTorch } from './player';
import { spawnBullet } from './weapons';
import { DYING, spawnDeadZombie, spawnZombie } from './zombies';
import { ZsHurt } from './zsEntity';

class BulletMaker extends PoolFactory<Entity> {
    create() : Entity {
        return spawnBullet();
    }
}

function playerAt(x : number, y : number) : Entity {
    const player = spawnPlayer(new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS));
    player.pos.set(x, y);
    return player;
}

function openFloor() : TileMap<ZsChunkData> {
    return new TileMap<ZsChunkData>(chunksFromRows(['................']));
}

function zombieAfter(player : Entity) : Entity {
    return spawnZombie(player, openFloor(), new Random(1));
}

function chunkAtOrigin() : ZsChunkData {
    return new ZsChunkData();
}

function doorway(side : number, at : number, width : number) : ChunkDoor {
    const door = new ChunkDoor();
    door.isHorizontal = side === DOOR_SIDE_TOP;
    door.x = side === DOOR_SIDE_TOP ? at : 0;
    door.y = side === DOOR_SIDE_TOP ? 0 : at;
    door.width = width;
    return door;
}

describe('spawnZombie', () => {
    it('builds an AI-driven enemy that collides with players, enemies and bullets', () => {
        const player = playerAt(0, 0);
        const zombie = zombieAfter(player);
        const collision = zombie.components.collision!;
        expect(isOn(zombie, zombie.components.ai)).toBe(true);
        expect(collision.layer).toBe(CollisionLayer.ENEMY);
        expect(collision.canCollideWith(player.components.collision!)).toBe(true);
        expect(zombie.components.movement!.speed).toBeGreaterThanOrEqual(14);
        expect(slotsOf(zombie).damage!.cooldown).toBeGreaterThan(0);
    });

    it('glows with eyes drawn over its sprite', () => {
        const zombie = zombieAfter(playerAt(0, 0));
        expect(slotsOf(zombie).appearance!.glowTexture).toBe(ZsTexture.ZOMBIE_EYES);
    });
});

describe('spawnDeadZombie', () => {
    it('falls, bursts into blood, then settles into a spreading pool that stays', () => {
        const body = spawnDeadZombie();
        const material = body.components.material!;
        slotsOf(body).spriteAnimator!.play();

        const shown : number[] = [];
        for (let time = 0; time < DYING.animationTime * 2; time += 0.5) {
            body.update(0.5);
            if (shown.length === 0 || shown[shown.length - 1] !== material.sprite) shown.push(material.sprite);
        }
        const frames = DYING.frames;
        expect(shown.length).toBe(frames.length);
        for (let i = 0; i < frames.length; i++) {
            expect(shown[i]).toBe(frames[i].sprite);
        }
        const appearance = slotsOf(body).appearance!;
        expect(appearance.width).toBe(appearance.height);
    });

    it('shows every death frame from the one sheet, in order, so the body never jumps in size', () => {
        const frames = DYING.frames;
        for (let i = 0; i < frames.length; i++) {
            const sprite = frames[i].sprite;
            expect(textureOfSprite(sprite)).toBe(ZsTexture.ZOMBIE_DEATH);
            expect(frameOfSprite(sprite)).toBeGreaterThanOrEqual(0);
            expect(frameOfSprite(sprite)).toBeLessThan(ZOMBIE_DEATH_FRAMES);
            if (i > 0) expect(frameOfSprite(sprite)).toBeGreaterThan(frameOfSprite(frames[i - 1].sprite));
        }
    });
});

describe('shadow casters', () => {
    it('makes the player, zombies and lamps cast shadows the size of their bodies', () => {
        const player = playerAt(0, 0);
        const zombie = zombieAfter(player);
        const playerCaster = slotsOf(player).shadowCaster!, zombieCaster = slotsOf(zombie).shadowCaster!;
        expect(playerCaster.pos === player.pos).toBe(true);
        expect(playerCaster.radius).toBe(21);
        expect(zombieCaster.pos === zombie.pos).toBe(true);
        expect(zombieCaster.radius).toBe(21);
    });

    it('casts no shadow from bullets', () => {
        expect(slotsOf(spawnBullet()).shadowCaster).toBeNull();
    });
});

describe('spawnPlayer', () => {
    it('places a controllable player that can open doors and be bitten', () => {
        const player = playerAt(50, 60);
        const door = spawnDoor(openFloor());
        expect(player.pos.x).toBe(50);
        expect(player.pos.y).toBe(60);
        expect(isOn(player, player.components.movement)).toBe(true);
        expect(player.components.interactor!.uses(door)).toBe(true);
        expect(player.components.collision!.behaviours.get(ZsHurt.ZOMBIE_DAMAGE)!.passive).toBe(true);
        const slots = slotsOf(player);
        expect(slots.health!.value).toBe(400);
        const light = slots.light!;
        expect(light.pos === player.pos).toBe(true);
        expect(light.isSight).toBe(true);
        expect(light.colour.r).toBe(0);
        expect(light.colour.g).toBe(0);
        expect(light.colour.b).toBe(0);
        expect(light.cone).toBeNull();
    });

    it('sees everything in line of sight across the whole screen, without lighting any of it', () => {
        const eyes = slotsOf(playerAt(50, 60)).light!;
        expect(eyes.radius).toBeGreaterThanOrEqual(1200);
        expect(eyes.colour.r).toBe(0);
        expect(eyes.colour.g).toBe(0);
        expect(eyes.colour.b).toBe(0);
    });

    it('carries a torch: a long, bright cone of light aimed wherever the player faces', () => {
        const player = playerAt(50, 60);
        const torch = slotsOf(spawnTorch(player)).light!;
        expect(torch.pos === player.pos).toBe(true);
        expect(torch.isSight).toBe(false);
        expect(torch.intensity).toBeGreaterThanOrEqual(1);
        expect(torch.cone!.aim === player.pos).toBe(true);
        expect(torch.cone!.halfAngle).toBeLessThan(Math.PI / 4);
    });

    it('shines like an old torch: yellowish, brightest in the middle of the beam, fading fast with distance', () => {
        const torch = slotsOf(spawnTorch(playerAt(0, 0))).light!;
        expect(torch.colour.r).toBeGreaterThan(torch.colour.b);
        expect(torch.colour.g).toBeGreaterThan(torch.colour.b);
        expect(torch.cone!.softEdge).toBeGreaterThan(torch.cone!.halfAngle / 2);
        expect(torch.fade).toBeGreaterThan(1);
    });

    it('flickers like a torch on its last batteries', () => {
        const torch = spawnTorch(playerAt(0, 0));
        const light = slotsOf(torch).light!;
        const brightnesses = new Set<number>();
        for (let i = 0; i < 20; i++) {
            torch.update(0.3);
            brightnesses.add(Math.round(light.intensity * 100));
        }
        expect(slotsOf(torch).flicker).not.toBeNull();
        expect(brightnesses.size).toBeGreaterThan(5);
    });

    it('plays its firing frames each time its gun fires, then rests on the idle frame', () => {
        const idle = spriteOf(ZsTexture.PLAYER, PlayerFrame.IDLE);
        const player = playerAt(0, 0);
        const gun = new Gun(new Point(0, 0, 0), new Pool<Entity>(new BulletMaker()));
        animateFiring(player, gun);
        const material = player.components.material!;
        const animator = slotsOf(player).spriteAnimator!;

        animator.update(1);
        expect(material.sprite).toBe(idle);
        gun.attack();
        animator.update(0.1);
        expect(material.sprite).toBe(spriteOf(ZsTexture.PLAYER, PlayerFrame.FIRING_FIRST));
        animator.update(0.5);
        expect(material.sprite).toBe(spriteOf(ZsTexture.PLAYER, PlayerFrame.FIRING_FIRST + 1));
        animator.update(5);
        expect(material.sprite).toBe(idle);
    });
});

describe('spawnBullet', () => {
    it('only hits enemies and is used up when it hits anything', () => {
        const bullet = spawnBullet();
        const collision = bullet.components.collision!;
        const player = playerAt(0, 0);
        expect(collision.canCollideWith(player.components.collision!)).toBe(false);
        expect(collision.canCollideWith(spawnBullet().components.collision!)).toBe(false);
        collision.setAsCollided();
        expect(bullet.active).toBe(false);
        expect(bullet.available).toBe(true);
    });
});

describe('DoorFactory with ZS doors', () => {
    it('fits a door over its doorway tiles and closes them', () => {
        const chunk = chunkAtOrigin();
        const tileMap = openFloor();
        const door = spawnDoor(tileMap);
        fitDoor(door, chunk, doorway(DOOR_SIDE_TOP, 4, 3), false, ZS_DOORS);
        expect(door.geometry.width).toBe(3 * TILE_SIZE);
        expect(door.geometry.height).toBe(TILE_SIZE);
        expect(door.pos.x).toBe(5.5 * TILE_SIZE);
        expect(door.pos.y).toBe(0.5 * TILE_SIZE);
        expect(tileMap.tileAt(4, 0)).toBe(TileType.DOOR);
        expect(tileMap.tileAt(6, 0)).toBe(TileType.DOOR);
        expect(tileMap.tileAt(7, 0)).toBe(TileType.FLOOR);
        door.components.interactable!.used.emit(playerAt(0, 0));
        expect(door.components.door!.isOpen).toBe(true);
    });

    it('fits doors on a left edge vertically, opened if remembered open', () => {
        const chunk = chunkAtOrigin();
        const rows : string[] = [];
        for (let i = 0; i < 16; i++) rows.push('.');
        const tileMap = new TileMap<ZsChunkData>(chunksFromRows(rows));
        const door = spawnDoor(tileMap);
        fitDoor(door, chunk, doorway(DOOR_SIDE_LEFT, 5, 2), true, ZS_DOORS);
        expect(door.geometry.width).toBe(TILE_SIZE);
        expect(door.geometry.height).toBe(2 * TILE_SIZE);
        expect(door.components.door!.isOpen).toBe(true);
        expect(tileMap.tileAt(0, 5)).toBe(TileType.FLOOR);
    });

    it('shows each door with its own sprite, turned the same way as the door', () => {
        const chunk = chunkAtOrigin();
        const tileMap = openFloor();
        const sideDoor = spawnDoor(tileMap), topDoor = spawnDoor(tileMap);
        fitDoor(sideDoor, chunk, doorway(DOOR_SIDE_LEFT, 5, 2), false, ZS_DOORS);
        fitDoor(topDoor, chunk, doorway(DOOR_SIDE_TOP, 4, 2), false, ZS_DOORS);

        const sideSprite = sideDoor.components.material!.sprite, topSprite = topDoor.components.material!.sprite;
        expect(sideSprite).toBe(spriteOf(doorTexture(DOOR_SIDE_LEFT, 2, false), 0));
        expect(topSprite).toBe(spriteOf(doorTexture(DOOR_SIDE_TOP, 2, false), 0));
        expect(sideSprite).not.toBe(topSprite);
        expect(sideDoor.geometry.width).toBe(TILE_SIZE);
        expect(sideDoor.geometry.height).toBe(2 * TILE_SIZE);
        expect(topDoor.geometry.width).toBe(2 * TILE_SIZE);
        expect(topDoor.geometry.height).toBe(TILE_SIZE);
    });
});
