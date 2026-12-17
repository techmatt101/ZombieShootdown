import { GameSlots, SlotsOf } from 'apparatus/sim/core/components/GameSlots';
import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Entity } from 'apparatus/sim/core/Entity';
import { CombatSlots } from 'apparatus/combat/sim/CombatSlots';
import { Health } from 'apparatus/combat/sim/Health';
import { Damage } from 'apparatus/combat/sim/Damage';
import { AnimationSlots, SpriteAnimator } from 'apparatus/animation/sim/SpriteAnimator';
import { LightSlots } from 'apparatus/lighting/sim/LightSlots';
import { Light } from 'apparatus/lighting/sim/Light';
import { Flicker } from 'apparatus/lighting/sim/Flicker';
import { ShadowCaster } from 'apparatus/lighting/sim/ShadowCaster';
import { Gun } from './components/Gun';
import { WeaponHolder } from './components/WeaponHolder';
import { Pointer } from './components/Pointer';
import { Lamp } from './components/Lamp';
import { MuzzleFlash } from './components/MuzzleFlash';
import { Appearance } from './components/Appearance';
import { PlayerControl } from './components/PlayerControl';
import { InteractKey } from './components/InteractKey';

export class ZsSlots extends GameSlots implements CombatSlots, AnimationSlots, LightSlots {
    health : Health | null = null;
    damage : Damage | null = null;
    spriteAnimator : SpriteAnimator | null = null;
    light : Light | null = null;
    flicker : Flicker | null = null;
    shadowCaster : ShadowCaster | null = null;
    gun : Gun | null = null;
    weaponHolder : WeaponHolder | null = null;
    pointer : Pointer | null = null;
    lamp : Lamp | null = null;
    muzzleFlash : MuzzleFlash | null = null;
    appearance : Appearance | null = null;
    playerControl : PlayerControl | null = null;
    interactKey : InteractKey | null = null;

    take(component : Component) : void {
        if (component instanceof Health) this.health = component as Health;
        else if (component instanceof Damage) this.damage = component as Damage;
        else if (component instanceof SpriteAnimator) this.spriteAnimator = component as SpriteAnimator;
        else if (component instanceof Light) this.light = component as Light;
        else if (component instanceof Flicker) this.flicker = component as Flicker;
        else if (component instanceof ShadowCaster) this.shadowCaster = component as ShadowCaster;
        else if (component instanceof Gun) this.gun = component as Gun;
        else if (component instanceof WeaponHolder) this.weaponHolder = component as WeaponHolder;
        else if (component instanceof Pointer) this.pointer = component as Pointer;
        else if (component instanceof Lamp) this.lamp = component as Lamp;
        else if (component instanceof MuzzleFlash) this.muzzleFlash = component as MuzzleFlash;
        else if (component instanceof Appearance) this.appearance = component as Appearance;
        else if (component instanceof PlayerControl) this.playerControl = component as PlayerControl;
        else if (component instanceof InteractKey) this.interactKey = component as InteractKey;
        else throw new Error('ZsSlots has no slot for this component');
    }
}

export class ZsSlotsOf extends SlotsOf<ZsSlots> {
    of(components : ComponentDirectory) : ZsSlots {
        return components.game as ZsSlots;
    }
}

export const ZS_SLOTS : ZsSlotsOf = new ZsSlotsOf();

export class ZsLightSlotsOf extends SlotsOf<LightSlots> {
    of(components : ComponentDirectory) : LightSlots {
        return components.game as ZsSlots;
    }
}

export const ZS_LIGHT_SLOTS : ZsLightSlotsOf = new ZsLightSlotsOf();

export function slotsOf(entity : Entity) : ZsSlots {
    return entity.components.game as ZsSlots;
}
