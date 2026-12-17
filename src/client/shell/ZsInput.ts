import type { IInputController } from 'apparatus/client/input/IInputController';
import type { ShellInput } from 'apparatus/client/shell/GameShell';
import { AimSource } from 'apparatus/contract/input/AimSource';
import type { InputHandler } from '../../lib/controllers/InputHandler';

export class ZsInput implements ShellInput {
    stickX = 0;
    stickY = 0;
    aimX = 0;
    aimY = 0;
    aimSource = AimSource.NONE;

    isHeld() {
        return false;
    }

    hold() {
    }

    releaseAll() {
    }

    clearOneOffs() {
    }
}

export class ZsControls implements IInputController {
    readonly #input : InputHandler;

    constructor(input : InputHandler) {
        this.#input = input;
    }

    load() {
        this.#input.load();
    }

    loadKeyBindings() {
    }

    update(dt : number) {
        this.#input.update(dt);
    }
}
