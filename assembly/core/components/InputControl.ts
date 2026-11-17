import { Component, ComponentDirectory, Entity, isOn } from '../Entity';
import { InputAction, InputState } from '../../lib/InputState';

export class InputControl extends Component {
    private entity: Entity;
    private input: InputState;

    constructor(entity: Entity, input: InputState) {
        super();
        this.entity = entity;
        this.input = input;
    }

    setEntity(entity: Entity): void {
        this.entity = entity;
    }

    update(dt: f64): void {
        const entity = this.entity, input = this.input;
        const movement = entity.components.movement;
        if (movement !== null) movement.direction.copy(input.movementCoordinates);
        const aim = input.directionCoordinates;
        if (aim.x !== 0 || aim.y !== 0) {
            entity.pos.direction = Math.atan2(aim.y, aim.x);
        }
        const weaponHolder = entity.components.weaponHolder;
        if (input.isKeyDown(InputAction.ACTION_1) && isOn(entity, weaponHolder)) {
            weaponHolder!.attack();
        }
    }

    build(components: ComponentDirectory): void {
        components.controller = this;
    }
}
