import { Entity, EntityKind } from '../Entity';
import { InputControl } from '../components/InputControl';
import { Interactor } from '../components/Interactor';
import { Movement } from '../components/Movement';
import { Collision, CollisionLayer } from '../components/Collision';
import { ShadowCaster } from '../components/ShadowCaster';
import { Material } from '../components/Material';
import { Light, LightColour, LightCone, NO_LIGHT } from '../components/Light';
import { SpriteAnimator } from '../components/SpriteAnimator';
import { Health } from '../components/Health';
import { Flicker } from '../components/Flicker';
import { Gun, WeaponListener } from '../components/Gun';
import { DamageCollisionBehaviour } from '../behaviours/DamageCollisionBehaviour';
import { DoorInteractionBehaviour } from '../behaviours/DoorInteractionBehaviour';
import { AnimationFrame, SpriteAnimationData } from '../animation/SpriteAnimation';
import { TEXTURE_PLAYER } from '../render/textures';
import { Box } from '../../lib/geometry/Box';
import { Circle } from '../../lib/geometry/Circle';
import { Point } from '../../lib/geometry/Point';
import { Vector } from '../../lib/geometry/Vector';
import { InputState } from '../../lib/InputState';
import { Texture } from '../../lib/Texture';

export const VIEW_DISTANCE: f64 = 1400;
const PLAYER_SPEED: f64 = 30;
const PLAYER_HEALTH: f64 = 400;
const PLAYER_SIZE: f64 = 48;
const TORCH_RADIUS: f64 = 700;
const TORCH_HALF_ANGLE: f64 = 0.6;
const TORCH_BRIGHTNESS: f64 = 1.7;
const TORCH_FADE: f64 = 1.8;
const TORCH_FLICKER_SEED: f64 = 3;
const OLD_BULB_YELLOW: LightColour = new LightColour(1, 0.84, 0.5);
const BODY_RADIUS: f64 = 21;
const FRAME_WIDTH: f64 = 30;
const FRAME_HEIGHT: f64 = 18;
const DRAWN_SCALE: f64 = 2.6;
export const IDLE_FRAME: i32 = 4;

function frame(index: i32, shownUntil: f64): AnimationFrame {
    return new AnimationFrame(0, <f64>index * FRAME_HEIGHT, FRAME_WIDTH, FRAME_HEIGHT, shownUntil);
}

const FIRING: SpriteAnimationData = new SpriteAnimationData(1.5, [frame(0, 0.4), frame(1, 0.75), frame(2, 1.1), frame(3, 1.45), frame(IDLE_FRAME, 1.5)], true);

export function spawnPlayer(position: Vector, input: InputState): Entity {
    const player = new Entity(EntityKind.PLAYER, new Point(position.x, position.y, 0), new Box(PLAYER_SIZE, PLAYER_SIZE));

    player.addComponent(new InputControl(player, input));
    const interactor = player.addComponent(new Interactor(input));
    player.addComponent(new Movement(player.pos, PLAYER_SPEED, 1));
    const collision = player.addComponent(Collision.ofCircle(new Circle(BODY_RADIUS, player.pos), CollisionLayer.PLAYER, CollisionLayer.ENEMY | CollisionLayer.PROP));
    player.addComponent(new ShadowCaster(player.pos, BODY_RADIUS));

    const material = player.addComponent(new Material());
    player.addComponent(new Light(player.pos, VIEW_DISTANCE).coloured(NO_LIGHT).asSight());
    material.setTexture(new Texture(TEXTURE_PLAYER, new Vector(), Math.round(FRAME_WIDTH * DRAWN_SCALE), Math.round(FRAME_HEIGHT * DRAWN_SCALE),
        new Vector(0, <f64>IDLE_FRAME * FRAME_HEIGHT), FRAME_WIDTH, FRAME_HEIGHT));
    player.addComponent(new SpriteAnimator(material, FIRING));

    const health = player.addComponent(new Health(PLAYER_HEALTH));
    collision.behaviours.zombieDamage = new DamageCollisionBehaviour().acceptDamage(health);
    interactor.behaviours.openDoor = new DoorInteractionBehaviour().openDoorsAs(player);

    player.build();
    return player;
}

class PlayFiringAnimation extends WeaponListener {
    constructor(private animator: SpriteAnimator) {
        super();
    }

    onFired(gun: Gun): void {
        this.animator.play();
    }
}

export function animateFiring(player: Entity, gun: Gun): void {
    gun.on(new PlayFiringAnimation(player.components.spriteAnimator!));
}

export function spawnTorch(player: Entity): Entity {
    const torch = new Entity(EntityKind.TORCH, new Point(), new Box(0, 0));
    const light = torch.addComponent(new Light(player.pos, TORCH_RADIUS)
        .brightness(TORCH_BRIGHTNESS)
        .coloured(OLD_BULB_YELLOW)
        .fading(TORCH_FADE)
        .shining(new LightCone(player.pos, TORCH_HALF_ANGLE, TORCH_HALF_ANGLE)));
    torch.addComponent(new Flicker(light, TORCH_BRIGHTNESS, TORCH_FLICKER_SEED));
    torch.build();
    return torch;
}
