import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { fitDoor, spawnDoor } from './DoorFactory';
import { DYING, spawnDeadZombie, spawnZombie } from './EnemyFactory';
import { animateFiring, spawnPlayer, spawnTorch } from './PlayerFactory';
import { spawnBullet } from './WeaponFactory';
import { CollisionLayer } from '../components/Collision';
import { Gun } from '../components/Gun';
import { Entity, isOn } from '../Entity';
import { TEXTURE_PLAYER, TEXTURE_ZOMBIE_EYES, doorTexture } from '../render/textures';
import { InputState } from '../../lib/InputState';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Pool, PoolFactory } from '../../lib/Pool';
import { Texture } from '../../lib/Texture';
import { chunksFromRows, generatedChunk } from '../../testing/worldFixtures';
import { DOOR, FLOOR, TILE_SIZE } from '../../world/constants';
import { Chunk } from '../../world/Chunk';
import { DOOR_SIDE_LEFT, DOOR_SIDE_TOP } from '../../world/generateChunk';
import { Random } from '../../world/random';
import { TileMap } from '../../world/TileMap';

const DEATH_SHEET_WIDTH: f64 = 144;

class BulletMaker extends PoolFactory<Entity> {
    create(): Entity {
        return spawnBullet();
    }
}

function playerAt(x: f64, y: f64): Entity {
    return spawnPlayer(new Vector(x, y), new InputState());
}

function chunkWithDoors(): Chunk {
    const chunk = generatedChunk(1, 0, 0);
    chunk.doorCount = 0;
    return chunk;
}

describe('spawnZombie', () => {
    test('builds an AI-driven enemy that collides with players, enemies and bullets', () => {
        const player = playerAt(0, 0);
        const zombie = spawnZombie(player, new Random(1));
        const collision = zombie.components.collision!;
        expect(isOn(zombie, zombie.components.ai)).equal(true);
        expect(collision.layer).equal(CollisionLayer.ENEMY);
        expect(collision.canCollideWith(player.components.collision!)).equal(true);
        expect(zombie.components.movement!.speed).greaterThanOrEqual(14);
        expect(zombie.components.damage!.cooldown).greaterThan(0);
    });

    test('loads glowing eyes alongside its sprite and normal map', () => {
        const zombie = spawnZombie(playerAt(0, 0), new Random(1));
        expect(zombie.components.material!.texture!.emissive).equal(TEXTURE_ZOMBIE_EYES);
    });
});

describe('spawnDeadZombie', () => {
    test('falls, bursts into blood, then settles into a spreading pool that stays', () => {
        const body = spawnDeadZombie();
        const texture = body.components.material!.texture!;
        body.components.spriteAnimator!.play();

        const shown: f64[] = [];
        for (let time: f64 = 0; time < DYING.animationTime * 2; time += 0.5) {
            body.update(0.5);
            if (shown.length === 0 || shown[shown.length - 1] !== texture.sourcePos.x) shown.push(texture.sourcePos.x);
        }
        const frames = DYING.frames;
        expect(shown.length).equal(frames.length);
        for (let i = 0; i < frames.length; i++) {
            expect(shown[i]).equal(frames[i].x);
        }
        expect(texture.sourceWidth).equal(texture.sourceHeight);
    });

    test('crops every death frame the same size and inside the sheet, so the body never jumps in size', () => {
        const frames = DYING.frames;
        for (let i = 0; i < frames.length; i++) {
            expect(frames[i].y).equal(0);
            expect(frames[i].width).equal(frames[0].width);
            expect(frames[i].height).equal(frames[0].height);
            expect(frames[i].x).greaterThanOrEqual(0);
            expect(frames[i].x + frames[i].width).lessThanOrEqual(DEATH_SHEET_WIDTH);
            if (i > 0) expect(frames[i].x).greaterThan(frames[i - 1].x);
        }
    });
});

describe('shadow casters', () => {
    test('makes the player, zombies and lamps cast shadows the size of their bodies', () => {
        const player = playerAt(0, 0);
        const zombie = spawnZombie(player, new Random(1));
        const playerCaster = player.components.shadowCaster!, zombieCaster = zombie.components.shadowCaster!;
        expect(playerCaster.pos === player.pos).equal(true);
        expect(playerCaster.radius).equal(21);
        expect(zombieCaster.pos === zombie.pos).equal(true);
        expect(zombieCaster.radius).equal(21);
    });

    test('casts no shadow from bullets', () => {
        expect(spawnBullet().components.shadowCaster).isNull();
    });
});

describe('spawnPlayer', () => {
    test('places a controllable player that can open doors and be bitten', () => {
        const player = playerAt(50, 60);
        expect(player.pos.x).equal(50);
        expect(player.pos.y).equal(60);
        expect(isOn(player, player.components.movement)).equal(true);
        expect(player.components.interactor!.behaviours.openDoor!.dominant).equal(true);
        expect(player.components.collision!.behaviours.zombieDamage!.passive).equal(true);
        expect(player.components.health!.value).equal(400);
        const light = player.components.light!;
        expect(light.pos === player.pos).equal(true);
        expect(light.isSight).equal(true);
        expect(light.colour.r).equal(0);
        expect(light.colour.g).equal(0);
        expect(light.colour.b).equal(0);
        expect(light.cone).isNull();
    });

    test('sees everything in line of sight across the whole screen, without lighting any of it', () => {
        const player = playerAt(50, 60);
        const eyes = player.components.light!;
        expect(eyes.radius).greaterThanOrEqual(1200);
        expect(eyes.colour.r).equal(0);
        expect(eyes.colour.g).equal(0);
        expect(eyes.colour.b).equal(0);
    });

    test('carries a torch: a long, bright cone of light aimed wherever the player faces', () => {
        const player = playerAt(50, 60);
        const torch = spawnTorch(player).components.light!;
        expect(torch.pos === player.pos).equal(true);
        expect(torch.isSight).equal(false);
        expect(torch.intensity).greaterThanOrEqual(1);
        expect(torch.cone!.aim === player.pos).equal(true);
        expect(torch.cone!.halfAngle).lessThan(Math.PI / 4);
    });

    test('shines like an old torch: yellowish, brightest in the middle of the beam, fading fast with distance', () => {
        const torch = spawnTorch(playerAt(0, 0)).components.light!;
        expect(torch.colour.r).greaterThan(torch.colour.b);
        expect(torch.colour.g).greaterThan(torch.colour.b);
        expect(torch.cone!.softEdge).greaterThan(torch.cone!.halfAngle / 2);
        expect(torch.fade).greaterThan(1);
    });

    test('flickers like a torch on its last batteries', () => {
        const torch = spawnTorch(playerAt(0, 0));
        const light = torch.components.light!;
        const brightnesses = new Set<i32>();
        for (let i = 0; i < 20; i++) {
            torch.update(0.3);
            brightnesses.add(<i32>Math.round(light.intensity * 100));
        }
        expect(torch.components.flicker).notNull();
        expect(brightnesses.size).greaterThan(5);
    });

    test('plays its firing frames each time its gun fires, then rests on the idle frame', () => {
        const frameHeight: f64 = 18, idleFrameTop: f64 = 72;
        const player = playerAt(0, 0);
        const gun = new Gun(new Point(), new Pool<Entity>(new BulletMaker()));
        animateFiring(player, gun);
        const texture = new Texture(TEXTURE_PLAYER, new Vector(0, 0), 78, 47, new Vector(0, idleFrameTop), 30, frameHeight);
        player.components.material!.setTexture(texture);
        const animator = player.components.spriteAnimator!;

        animator.update(1);
        expect(texture.sourcePos.y).equal(idleFrameTop);
        gun.attack();
        animator.update(0.1);
        expect(texture.sourcePos.y).equal(0);
        animator.update(0.5);
        expect(texture.sourcePos.y).equal(frameHeight);
        animator.update(5);
        expect(texture.sourcePos.y).equal(idleFrameTop);
    });
});

describe('spawnBullet', () => {
    test('only hits enemies and is used up when it hits anything', () => {
        const bullet = spawnBullet();
        const collision = bullet.components.collision!;
        const player = playerAt(0, 0);
        expect(collision.canCollideWith(player.components.collision!)).equal(false);
        expect(collision.canCollideWith(spawnBullet().components.collision!)).equal(false);
        collision.setAsCollided();
        expect(bullet.active).equal(false);
        expect(bullet.available).equal(true);
    });
});

describe('DoorFactory', () => {
    test('fits a door over its doorway tiles and closes them', () => {
        const chunk = chunkWithDoors();
        chunk.addDoor(DOOR_SIDE_TOP, 4, 3);
        const tileMap = new TileMap(chunksFromRows(['................']));
        const door = spawnDoor(tileMap);
        fitDoor(door, chunk, chunk.doors[0], false);
        expect(door.geometry.width).equal(3 * TILE_SIZE);
        expect(door.geometry.height).equal(TILE_SIZE);
        expect(door.pos.x).equal(5.5 * TILE_SIZE);
        expect(door.pos.y).equal(0.5 * TILE_SIZE);
        expect(tileMap.tileAt(4, 0)).equal(DOOR);
        expect(tileMap.tileAt(6, 0)).equal(DOOR);
        expect(tileMap.tileAt(7, 0)).equal(FLOOR);
        expect(door.components.interactable!.behaviours.openDoor!.passive).equal(true);
    });

    test('fits doors on a left edge vertically, opened if remembered open', () => {
        const chunk = chunkWithDoors();
        chunk.addDoor(DOOR_SIDE_LEFT, 5, 2);
        const rows: string[] = [];
        for (let i = 0; i < 16; i++) rows.push('.');
        const tileMap = new TileMap(chunksFromRows(rows));
        const door = spawnDoor(tileMap);
        fitDoor(door, chunk, chunk.doors[0], true);
        expect(door.geometry.width).equal(TILE_SIZE);
        expect(door.geometry.height).equal(2 * TILE_SIZE);
        expect(door.components.door!.isOpen).equal(true);
        expect(tileMap.tileAt(0, 5)).equal(FLOOR);
    });

    test('shows each door with its own texture, turned the same way as the door', () => {
        const chunk = chunkWithDoors();
        chunk.addDoor(DOOR_SIDE_LEFT, 5, 2);
        chunk.addDoor(DOOR_SIDE_TOP, 4, 2);
        const tileMap = new TileMap(chunksFromRows(['................']));
        const sideDoor = spawnDoor(tileMap), topDoor = spawnDoor(tileMap);
        fitDoor(sideDoor, chunk, chunk.doors[0], false);
        fitDoor(topDoor, chunk, chunk.doors[1], false);

        const sideTexture = sideDoor.components.material!.texture!, topTexture = topDoor.components.material!.texture!;
        expect(sideTexture.id).equal(doorTexture(DOOR_SIDE_LEFT, 2, false));
        expect(topTexture.id).equal(doorTexture(DOOR_SIDE_TOP, 2, false));
        expect(sideTexture.id).notEqual(topTexture.id);
        expect(sideTexture.width).equal(TILE_SIZE);
        expect(sideTexture.height).equal(2 * TILE_SIZE);
        expect(topTexture.width).equal(2 * TILE_SIZE);
        expect(topTexture.height).equal(TILE_SIZE);
    });
});
