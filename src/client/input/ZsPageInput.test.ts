import { describe, expect, it } from 'vitest';
import { ZsAction } from '../../contract/input/ZsAction';
import { PageAction, PressToggle, ZsPageInputFrame } from './ZsPageInput';

describe('the page input', () => {
    it('holds the page actions apart from the sim\'s, which the sim\'s frame still holds', () => {
        const input = new ZsPageInputFrame();
        input.hold(PageAction.ZOOM_IN, true);
        input.hold(ZsAction.FIRE, true);
        expect([input.isHeld(PageAction.ZOOM_IN), input.isHeld(PageAction.ZOOM_OUT), input.isHeld(ZsAction.FIRE), input.held.length]).toEqual([true, false, true, 6]);
        input.releaseAll();
        expect([input.isHeld(PageAction.ZOOM_IN), input.isHeld(ZsAction.FIRE)]).toEqual([false, false]);
    });

    it('turns a toggle over once for each press, however quick, and not for a key held down', () => {
        const input = new ZsPageInputFrame();
        const debugView = new PressToggle(input, PageAction.TOGGLE_DEBUG, false);
        input.hold(PageAction.TOGGLE_DEBUG, true);
        input.hold(PageAction.TOGGLE_DEBUG, true);
        debugView.update();
        expect(debugView.isOn).toBe(true);
        input.hold(PageAction.TOGGLE_DEBUG, false);
        input.hold(PageAction.TOGGLE_DEBUG, true);
        input.hold(PageAction.TOGGLE_DEBUG, false);
        input.hold(PageAction.TOGGLE_DEBUG, true);
        debugView.update();
        expect(debugView.isOn).toBe(true);
    });
});
