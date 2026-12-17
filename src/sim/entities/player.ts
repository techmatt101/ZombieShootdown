import { Entity } from 'apparatus/sim/core/Entity';
import { Material } from 'apparatus/sim/core/components/Material';
import { Movement } from 'apparatus/sim/core/components/Movement';
import { Collision, CollisionLayer } from 'apparatus/sim/core/components/Collision';
import { Interactor } from 'apparatus/sim/core/components/Interactor';
import { Box } from 'apparatus/sim/geometry/Box';
import { Circle } from 'apparatus/sim/geometry/Circle';
import { InputState } from 'apparatus/sim/input/InputState';
import { TILE_SIZE } from 'apparatus/contract/world/constants';
import { Health } from 'apparatus/combat/sim/Health';
import { DamageCollisionBehaviour } from 'apparatus/combat/sim/DamageCollisionBehaviour';
import { SpriteAnimator } from 'apparatus/animation/sim/SpriteAnimator';
import { AnimationFrame, SpriteAnimationData } from 'apparatus/animation/sim/SpriteAnimation';
import { Light, LightColour, LightCone } from 'apparatus/lighting/sim/Light';
import { Flicker } from 'apparatus/lighting/sim/Flicker';
import { ShadowCaster } from 'apparatus/lighting/sim/ShadowCaster';
import { Listener } from 'apparatus/sim/util/Signal';
import { PlayerFrame, ZsTexture, spriteOf } from '../../contract/sprites/zsSprites';
import { Appearance } from '../components/Appearance';
import { Gun } from '../components/Gun';
import { InteractKey } from '../components/InteractKey';
import { PlayerControl } from '../components/PlayerControl';
import { slotsOf } from '../ZsSlots';
import { ZsHurt, ZsKind, at, zsEntity } from './zsEntity';

export const VIEW_DISTANCE : number = 1400;
const PLAYER_SPEED : number = 30;
const PLAYER_HEALTH : number = 400;
const PLAYER_SIZE : number = 48;
const TORCH_RADIUS : number = 700;
const TORCH_HALF_ANGLE : number = 0.6;
const TORCH_BRIGHTNESS : number = 1.7;
const TORCH_FADE : number = 1.8;
const TORCH_FLICKER_SEED : number = 3;
const OLD_BULB_YELLOW : LightColour = new LightColour(1, 0.84, 0.5);
const NO_LIGHT : LightColour = new LightColour(0, 0, 0);
const BODY_RADIUS : number = 21;
const FRAME_WIDTH : number = 30;
const FRAME_HEIGHT : number = 18;
const DRAWN_SCALE : number = 2.6;
const PLAYER_COLLIDES_WITH : i32 = CollisionLayer.ENEMY | CollisionLayer.PROP;

function frame(index : i32, shownUntil : number) : AnimationFrame {
    return new AnimationFrame(spriteOf(ZsTexture.PLAYER, index), shownUntil);
}

const FIRING : SpriteAnimationData = new SpriteAnimationData(1.5, [
    frame(PlayerFrame.FIRING_FIRST, 0.4), frame(1, 0.75), frame(2, 1.1), frame(3, 1.45), frame(PlayerFrame.IDLE, 1.5),
], true);

function usesAnything(thing : Entity) : boolean {
    return true;
}

export function spawnPlayer(input : InputState) : Entity {
    const player = zsEntity(ZsKind.PLAYER, at(0, 0), new Box(PLAYER_SIZE, PLAYER_SIZE));

    player.addComponent(new PlayerControl(player, input));
    const interactor = player.addComponent(new Interactor());
    interactor.reach = TILE_SIZE;
    interactor.uses = usesAnything;
    player.addComponent(new InteractKey(interactor, input));
    const movement = player.addComponent(new Movement(player.pos, PLAYER_SPEED, 1));
    movement.normalises = true;
    const collision = player.addComponent(Collision.circle(new Circle(BODY_RADIUS, player.pos), CollisionLayer.PLAYER, PLAYER_COLLIDES_WITH));
    player.addComponent(new ShadowCaster(player.pos, BODY_RADIUS));

    const material = player.addComponent(new Material());
    player.addComponent(new Light(player.pos, VIEW_DISTANCE).coloured(NO_LIGHT).asSight());
    material.setSprite(spriteOf(ZsTexture.PLAYER, PlayerFrame.IDLE));
    player.addComponent(new Appearance(Math.round(FRAME_WIDTH * DRAWN_SCALE), Math.round(FRAME_HEIGHT * DRAWN_SCALE)));
    player.addComponent(new SpriteAnimator(material, FIRING));

    const health = player.addComponent(new Health(PLAYER_HEALTH));
    collision.behaviours.set(ZsHurt.ZOMBIE_DAMAGE, new DamageCollisionBehaviour().acceptDamage(health));

    player.build();
    return player;
}

class PlayFiringAnimation extends Listener<Gun> {
    private animator : SpriteAnimator;

    constructor(animator : SpriteAnimator) {
        super();
        this.animator = animator;
    }

    hear(gun : Gun) : void {
        this.animator.play();
    }
}

export function animateFiring(player : Entity, gun : Gun) : void {
    gun.fired.on(new PlayFiringAnimation(slotsOf(player).spriteAnimator!));
}

export function spawnTorch(player : Entity) : Entity {
    const torch = zsEntity(ZsKind.TORCH, at(0, 0), new Box(0, 0));
    const light = torch.addComponent(new Light(player.pos, TORCH_RADIUS)
        .brightness(TORCH_BRIGHTNESS)
        .coloured(OLD_BULB_YELLOW)
        .fading(TORCH_FADE)
        .shining(new LightCone(player.pos, TORCH_HALF_ANGLE, TORCH_HALF_ANGLE)));
    torch.addComponent(new Flicker(light, TORCH_BRIGHTNESS, TORCH_FLICKER_SEED));
    torch.build();
    return torch;
}
