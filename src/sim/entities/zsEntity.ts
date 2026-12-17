import { Entity } from 'apparatus/sim/core/Entity';
import { Box } from 'apparatus/sim/geometry/Box';
import { Point } from 'apparatus/sim/geometry/Point';
import { ZsSlots } from '../ZsSlots';

export enum ZsKind {
    NONE,
    PLAYER,
    TORCH,
    GUN,
    BULLET,
    MUZZLE_FLASH,
    ZOMBIE,
    DEAD_ZOMBIE,
    LAMP,
    WALL_LIGHT,
    DOOR,
    BUNNY,
    POINTER,
}

const KIND_NAMES : string[] = [
    'None', 'Player', 'Torch', 'Gun', 'Bullet', 'MuzzleFlash', 'Zombie', 'DeadZombie', 'Lamp', 'WallLight', 'Door', 'Bunny', 'Pointer',
];

export const BACKGROUND_LAYER : i32 = 0;
export const PROP_LAYER : i32 = 5;
export const ENEMY_LAYER : i32 = 9;
export const FOREGROUND_LAYER : i32 = 10;

export enum ZsHurt {
    ZOMBIE_DAMAGE,
    PLAYER_DAMAGE,
}

export function zsEntity(kind : ZsKind, pos : Point, geometry : Box) : Entity {
    const entity = new Entity(KIND_NAMES[kind], pos, geometry, kind);
    entity.components.game = new ZsSlots();
    return entity;
}

export function at(x : number, y : number) : Point {
    return new Point(x, y, 0);
}
