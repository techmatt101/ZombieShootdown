import { ZsInputFrame } from '../../contract/input/ZsInputFrame';

const PAGE_ACTION_BASE = 100;

export enum PageAction {
    ZOOM_IN = PAGE_ACTION_BASE,
    ZOOM_OUT,
    TOGGLE_DEBUG,
}

const PAGE_ACTIONS = PageAction.TOGGLE_DEBUG - PAGE_ACTION_BASE + 1;

export class ZsPageInputFrame extends ZsInputFrame {
    readonly #pageHeld : boolean[] = [false, false, false];
    readonly #presses = new Uint32Array(PAGE_ACTIONS);

    pressCount(action : PageAction) : number {
        return this.#presses[action - PAGE_ACTION_BASE];
    }

    override isHeld(action : number) : boolean {
        return action >= PAGE_ACTION_BASE ? this.#pageHeld[action - PAGE_ACTION_BASE] : super.isHeld(action);
    }

    override hold(action : number, isDown : boolean) : void {
        if (action < PAGE_ACTION_BASE) {
            super.hold(action, isDown);
            return;
        }
        const at = action - PAGE_ACTION_BASE;
        if (isDown && !this.#pageHeld[at]) this.#presses[at]++;
        this.#pageHeld[at] = isDown;
    }

    override releaseAll() : void {
        super.releaseAll();
        const held = this.#pageHeld;
        for (let i = 0; i < held.length; i++) held[i] = false;
    }
}

export class PressToggle {
    isOn : boolean;
    readonly #input : ZsPageInputFrame;
    readonly #action : PageAction;
    #handledPresses : number;

    constructor(input : ZsPageInputFrame, action : PageAction, isOn : boolean) {
        this.#input = input;
        this.#action = action;
        this.isOn = isOn;
        this.#handledPresses = input.pressCount(action);
    }

    update() {
        const presses = this.#input.pressCount(this.#action);
        if ((presses - this.#handledPresses) % 2 === 1) this.isOn = !this.isOn;
        this.#handledPresses = presses;
    }
}
