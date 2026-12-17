import type { ShellInput } from 'apparatus/client/shell/GameShell';
import { AimSource } from 'apparatus/contract/input/AimSource';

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
