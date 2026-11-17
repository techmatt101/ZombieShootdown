import { Entity, EntityKind } from '../Entity';
import { Material } from '../components/Material';
import { Movement } from '../components/Movement';
import { Collision } from '../components/Collision';
import { TEXTURE_BUNNY } from '../render/textures';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { Texture } from '../../lib/Texture';

const BUNNY_WIDTH: f64 = 26;
const BUNNY_HEIGHT: f64 = 37;

export function spawnBunny(): Entity {
    const bunny = new Entity(EntityKind.BUNNY, new Point(), new Box(BUNNY_WIDTH, BUNNY_HEIGHT));
    const material = bunny.addComponent(new Material());
    bunny.addComponent(new Movement(bunny.pos));
    bunny.addComponent(Collision.ofBox(bunny.geometry));
    material.setTexture(new Texture(TEXTURE_BUNNY, new Vector(), BUNNY_WIDTH, BUNNY_HEIGHT));
    bunny.build();
    return bunny;
}
