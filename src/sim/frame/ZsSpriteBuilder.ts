import { Entity, isOn } from 'apparatus/sim/core/Entity';
import { Material } from 'apparatus/sim/core/components/Material';
import { Camera } from 'apparatus/sim/view/Camera';
import { NO_SPRITE, frameOfSprite, spriteOf } from '../../contract/sprites/zsSprites';
import { FLOATS_PER_ZS_SPRITE, ZsShade, ZsSpriteAt, ZsSpriteKind } from '../../contract/frame/zsFrameLayout';
import { MOST_SPRITES, ZsSpriteRecord } from '../../contract/frame/ZsSpriteRecord';
import { Appearance } from '../components/Appearance';
import { ZsSlots } from '../ZsSlots';

const SUBPIXEL_SNAP_MARGIN : number = 1;

function appearanceOf(entity : Entity) : Appearance | null {
    const slots = entity.components.game;
    if (slots === null) return null;
    return (slots as ZsSlots).appearance;
}

function drawnWidth(entity : Entity, material : Material, appearance : Appearance | null) : number {
    return material.sprite !== NO_SPRITE && appearance !== null ? appearance.width : entity.geometry.width;
}

function drawnHeight(entity : Entity, material : Material, appearance : Appearance | null) : number {
    return material.sprite !== NO_SPRITE && appearance !== null ? appearance.height : entity.geometry.height;
}

export function drawRadius(entity : Entity, material : Material, appearance : Appearance | null) : number {
    const geometry = entity.geometry;
    const left = -geometry.width / 2, top = -geometry.height / 2;
    const right = left + drawnWidth(entity, material, appearance);
    const bottom = top + drawnHeight(entity, material, appearance);
    return Math.hypot(Math.max(Math.abs(left), Math.abs(right)), Math.max(Math.abs(top), Math.abs(bottom))) + SUBPIXEL_SNAP_MARGIN;
}

export class ZsSpriteBuilder {
    readonly record : ZsSpriteRecord = new ZsSpriteRecord();

    build(entities : Entity[], camera : Camera) : ZsSpriteRecord {
        this.record.count = 0;
        for (let i = 0; i < entities.length; i++) {
            const entity = entities[i];
            const material = entity.components.material;
            if (material === null || !isOn(entity, material)) continue;
            const appearance = appearanceOf(entity);
            if (!camera.isInCurrentView(entity.pos, drawRadius(entity, material, appearance))) continue;
            this.queueEntity(entity, material, appearance);
        }
        for (let i = 0; i < entities.length; i++) {
            const entity = entities[i];
            const material = entity.components.material;
            if (material === null) continue;
            const appearance = appearanceOf(entity);
            if (appearance === null || !appearance.hasGlow || material.sprite === NO_SPRITE) continue;
            if (!isOn(entity, material) || !camera.isInCurrentView(entity.pos, drawRadius(entity, material, appearance))) continue;
            const kind = appearance.isHiddenOutOfSight ? ZsSpriteKind.ADDITIVE_IN_SIGHT : ZsSpriteKind.ADDITIVE;
            this.place(entity, spriteOf(appearance.glowTexture, frameOfSprite(i32(material.sprite))), kind, appearance.width, appearance.height, material.opacity, ZsShade.AS_PAINTED);
        }
        return this.record;
    }

    private queueEntity(entity : Entity, material : Material, appearance : Appearance | null) : void {
        const isAdditive = appearance !== null && appearance.isAdditive;
        const isHidden = appearance !== null && appearance.isHiddenOutOfSight;
        const kind = isAdditive ? ZsSpriteKind.ADDITIVE : isHidden ? ZsSpriteKind.SCENE_IN_SIGHT : ZsSpriteKind.SCENE;
        const shade = material.sprite === NO_SPRITE ? ZsShade.BLACK : ZsShade.AS_PAINTED;
        this.place(entity, material.sprite, kind, drawnWidth(entity, material, appearance), drawnHeight(entity, material, appearance), material.opacity, shade);
    }

    private place(entity : Entity, sprite : number, kind : ZsSpriteKind, width : number, height : number, alpha : number, shade : ZsShade) : void {
        const record = this.record;
        if (record.count === MOST_SPRITES) return;
        const numbers = record.numbers;
        const at = record.count * FLOATS_PER_ZS_SPRITE;
        const pos = entity.pos, geometry = entity.geometry;
        numbers[at + ZsSpriteAt.X] = pos.x as f32;
        numbers[at + ZsSpriteAt.Y] = pos.y as f32;
        numbers[at + ZsSpriteAt.ROTATION] = pos.direction as f32;
        numbers[at + ZsSpriteAt.LEFT] = -geometry.width / 2 as f32;
        numbers[at + ZsSpriteAt.TOP] = -geometry.height / 2 as f32;
        numbers[at + ZsSpriteAt.WIDTH] = width as f32;
        numbers[at + ZsSpriteAt.HEIGHT] = height as f32;
        numbers[at + ZsSpriteAt.ALPHA] = alpha as f32;
        numbers[at + ZsSpriteAt.SPRITE] = sprite as f32;
        numbers[at + ZsSpriteAt.KIND] = kind as f32;
        numbers[at + ZsSpriteAt.SHADE] = shade as f32;
        record.count++;
    }
}
