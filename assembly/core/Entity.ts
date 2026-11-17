import { DebugShapes } from './render/DebugShapes';
import { Box } from '../lib/geometry/Box';
import { Point } from '../lib/geometry/Point';
import { Poolable } from '../lib/Pool';
import { AI } from './components/AI';
import { Collision } from './components/Collision';
import { Damage } from './components/Damage';
import { Door } from './components/Door';
import { Flicker } from './components/Flicker';
import { Gun } from './components/Gun';
import { Health } from './components/Health';
import { InputControl } from './components/InputControl';
import { Interactable } from './components/Interactable';
import { Interactor } from './components/Interactor';
import { Lamp } from './components/Lamp';
import { Light } from './components/Light';
import { Material } from './components/Material';
import { Movement } from './components/Movement';
import { MuzzleFlash } from './components/MuzzleFlash';
import { Pointer } from './components/Pointer';
import { ShadowCaster } from './components/ShadowCaster';
import { SpriteAnimator } from './components/SpriteAnimator';
import { WeaponHolder } from './components/WeaponHolder';

export enum EntityKind {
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

export abstract class Component {
    active: bool = true;

    update(dt: f64): void {}

    reset(): void {}

    drawDebug(debug: DebugShapes): void {}

    abstract build(components: ComponentDirectory): void;
}

export class ComponentDirectory {
    controller: InputControl | null = null;
    ai: AI | null = null;
    collision: Collision | null = null;
    material: Material | null = null;
    movement: Movement | null = null;
    health: Health | null = null;
    damage: Damage | null = null;
    weaponHolder: WeaponHolder | null = null;
    gun: Gun | null = null;
    spriteAnimator: SpriteAnimator | null = null;
    pointer: Pointer | null = null;
    interactor: Interactor | null = null;
    interactable: Interactable | null = null;
    door: Door | null = null;
    muzzleFlash: MuzzleFlash | null = null;
    light: Light | null = null;
    lamp: Lamp | null = null;
    flicker: Flicker | null = null;
    shadowCaster: ShadowCaster | null = null;
}

let nextEntityId: i32 = 0;

export function isOn(entity: Entity, component: Component | null): bool {
    return entity.active && component !== null && component.active;
}

export class Entity extends Poolable {
    id: i32;
    kind: EntityKind;
    pos: Point;
    geometry: Box;
    components: ComponentDirectory = new ComponentDirectory();
    active: bool = true;
    private componentList: Component[] = [];

    constructor(kind: EntityKind, pos: Point, geometry: Box) {
        super();
        this.id = nextEntityId++;
        this.kind = kind;
        this.pos = pos;
        this.geometry = geometry;
        geometry.pos = pos;
    }

    addComponent<T extends Component>(component: T): T {
        this.componentList.push(component);
        component.build(this.components);
        return component;
    }

    build(): void {
        const componentList = this.componentList;
        for (let i = 0; i < componentList.length; i++) {
            const component = unchecked(componentList[i]);
            component.active = true;
            component.build(this.components);
        }
    }

    reset(): void {
        this.active = true;
        const componentList = this.componentList;
        for (let i = 0; i < componentList.length; i++) {
            unchecked(componentList[i]).reset();
        }
    }

    release(): void {
        this.active = false;
        this.available = true;
    }

    drawDebug(debug: DebugShapes): void {
        if (!this.active) return;
        const componentList = this.componentList;
        for (let i = 0; i < componentList.length; i++) {
            const component = unchecked(componentList[i]);
            if (component.active) component.drawDebug(debug);
        }
    }

    update(dt: f64): void {
        if (!this.active) return;
        const componentList = this.componentList;
        for (let i = 0; i < componentList.length; i++) {
            const component = unchecked(componentList[i]);
            if (component.active) component.update(dt);
        }
    }
}
