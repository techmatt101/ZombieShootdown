import { Vector } from './geometry/Vector';

export enum InputAction {
    ACTION_1,
    INTERACT,
}

export enum InputField {
    MOVE_X,
    MOVE_Y,
    AIM_X,
    AIM_Y,
    FIRE,
    INTERACT,
}

export const INPUT_FIELDS: i32 = 8;

export class InputState {
    movementCoordinates: Vector = new Vector();
    directionCoordinates: Vector = new Vector();
    private isFiring: bool = false;
    private isInteracting: bool = false;

    isKeyDown(action: InputAction): bool {
        return action === InputAction.ACTION_1 ? this.isFiring : this.isInteracting;
    }

    press(action: InputAction): void {
        this.setKey(action, true);
    }

    release(action: InputAction): void {
        this.setKey(action, false);
    }

    readFrom(buffer: StaticArray<f64>): void {
        this.movementCoordinates.set(unchecked(buffer[InputField.MOVE_X]), unchecked(buffer[InputField.MOVE_Y]));
        this.directionCoordinates.set(unchecked(buffer[InputField.AIM_X]), unchecked(buffer[InputField.AIM_Y]));
        this.isFiring = unchecked(buffer[InputField.FIRE]) !== 0;
        this.isInteracting = unchecked(buffer[InputField.INTERACT]) !== 0;
    }

    private setKey(action: InputAction, isDown: bool): void {
        if (action === InputAction.ACTION_1) {
            this.isFiring = isDown;
        } else {
            this.isInteracting = isDown;
        }
    }
}
