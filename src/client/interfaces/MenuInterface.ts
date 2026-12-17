import type { IUI } from './IUI';
import { Config } from '../../config';
import { byId } from '../../lib/dom';
import { isLightingOn, rememberLighting } from '../settings';

const ON = 'On';
const OFF = 'Off';

export interface MenuActions {
    startArcade() : void;
    startDevLevel() : void;
    startBunnyTest() : void;
}

export class MenuInterface implements IUI {
    #container : HTMLElement;
    #welcome : HTMLElement;
    #options : HTMLElement;

    constructor(actions : MenuActions) {
        const play = byId('play');
        const menu = byId('interface');
        this.#container = menu;
        this.#welcome = byId('welcome');
        this.#options = byId('options');
        const about = byId('about');
        const option = byId('option');
        const devLevel = byId('dev');
        const view = byId('game-container');
        const canvases = [byId<HTMLCanvasElement>('game')];

        document.addEventListener('fullscreenchange', () => {
            if (document.fullscreenElement === view) {
                const { width, height } = view.getBoundingClientRect();
                for (let i = 0; i < canvases.length; i++) {
                    canvases[i].width = width;
                    canvases[i].height = height;
                }
            }
        });

        about.addEventListener('click', () => {
            view.requestFullscreen().catch((error) => console.warn('Fullscreen unavailable', error));
        });

        const hideMenuThenStartAfterRepaint = (setup : () => void) => {
            menu.hidden = true;
            setTimeout(setup, 0);
        };

        play.addEventListener('click', () => hideMenuThenStartAfterRepaint(actions.startArcade));
        devLevel.addEventListener('click', () => hideMenuThenStartAfterRepaint(actions.startDevLevel));
        option.addEventListener('click', () => this.#showOptions());
        byId('bunnies').addEventListener('click', () => hideMenuThenStartAfterRepaint(actions.startBunnyTest));
        byId('options-back').addEventListener('click', () => this.show());
        const lighting = byId('option-lighting');
        lighting.textContent = isLightingOn() ? ON : OFF;
        lighting.addEventListener('click', () => {
            const isOn = !isLightingOn();
            rememberLighting(isOn);
            lighting.textContent = isOn ? ON : OFF;
        });

        const startsInDevLevel = new URLSearchParams(location.search).has('dev');
        if (startsInDevLevel) {
            setTimeout(() => hideMenuThenStartAfterRepaint(actions.startDevLevel), 100);
        } else if (Config.skipMenu) {
            setTimeout(() => hideMenuThenStartAfterRepaint(actions.startArcade), 100);
        }
    }

    show() {
        this.#container.hidden = false;
        this.#options.hidden = true;
        this.#welcome.hidden = false;
    }

    hide() {
        this.#welcome.hidden = true;
        this.#options.hidden = true;
    }

    #showOptions() {
        this.#welcome.hidden = true;
        this.#options.hidden = false;
    }

    update(dt : number) {
    }

    present(isDebugViewOn : boolean) {
    }
}
