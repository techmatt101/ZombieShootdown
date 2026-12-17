import { Component } from 'apparatus/sim/core/components/Component';
import { ComponentDirectory } from 'apparatus/sim/core/components/ComponentDirectory';
import { Entity, isOn } from 'apparatus/sim/core/Entity';
import { InputState } from 'apparatus/sim/input/InputState';
import { ZsAction } from '../../contract/input/ZsAction';
import { slotsOf } from '../ZsSlots';

export class PlayerControl extends Component {
    private entity : Entity;
    private input : InputState;

    constructor(entity : Entity, input : InputState) {
        super();
        this.entity = entity;
        this.input = input;
    }

    setEntity(entity : Entity) : void {
        this.entity = entity;
    }

    update(dt : number) : void {
        const entity = this.entity, input = this.input;
        const movement = entity.components.movement;
        if (movement !== null) movement.direction.copy(input.movementCoordinates);
        const aim = input.directionCoordinates;
        if (aim.x !== 0 || aim.y !== 0) {
            entity.pos.direction = Math.atan2(aim.y, aim.x);
        }
        const weaponHolder = slotsOf(entity).weaponHolder;
        if (input.isKeyDown(ZsAction.FIRE) && weaponHolder !== null && isOn(entity, weaponHolder)) {
            weaponHolder.attack();
        }
    }

    build(components : ComponentDirectory) : void {
        components.toGameSlot(this);
    }
}
