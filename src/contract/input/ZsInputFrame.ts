import { AimSource } from 'apparatus/contract/input/AimSource';
import { InputSource } from 'apparatus/contract/input/InputSource';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS } from './ZsAction';

function flags(count : i32) : boolean[] {
    const out = new Array<boolean>();
    for (let i = 0; i < count; i++) out.push(false);
    return out;
}

export class ZsInputFrame implements InputSource {
    stickX : number = 0;
    stickY : number = 0;
    aimX : number = 0;
    aimY : number = 0;
    aimSource : AimSource = AimSource.NONE;
    held : boolean[] = flags(ZS_ACTIONS);
    actionButtonHeld : boolean = false;
    taps : boolean[] = flags(ZS_SCREEN_BUTTONS);

    isHeld(action : i32) : boolean {
        return this.held[action];
    }

    hold(action : i32, isDown : boolean) : void {
        this.held[action] = isDown;
    }

    releaseAll() : void {
        for (let i = 0; i < this.held.length; i++) this.held[i] = false;
        this.actionButtonHeld = false;
    }

    clearOneOffs() : void {
        for (let i = 0; i < this.taps.length; i++) this.taps[i] = false;
    }
}
