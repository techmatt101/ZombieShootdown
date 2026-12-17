import { GameInterface, type PlayedGame } from './interfaces/GameInterface';
import { GameOverInterface, type GameOverActions, type GameResult } from './interfaces/GameOverInterface';
import type { IUI } from './interfaces/IUI';
import { MenuInterface, type MenuActions } from './interfaces/MenuInterface';
import type { IUpdate } from '../lib/IUpdate';
import { byId } from '../lib/dom';

export class InterfaceController implements IUpdate {
    #menu : MenuInterface;
    #gameOver : GameOverInterface;
    #ui : IUI;


    constructor(actions : MenuActions & GameOverActions) {
        this.#menu = new MenuInterface(actions);
        this.#gameOver = new GameOverInterface(actions);
        this.#ui = this.#menu;
    }

    loaded(game : PlayedGame) {
        this.#ui = new GameInterface(game);
    }

    present(isDebugViewOn : boolean) {
        this.#ui.present(isDebugViewOn);
    }

    gameOver(result : GameResult) {
        this.#menu.hide();
        this.#gameOver.show(result);
        this.#ui = this.#gameOver;
    }

    showMenu() {
        this.#gameOver.hide();
        byId('hud').hidden = true;
        this.#menu.show();
        this.#ui = this.#menu;
    }

    update(dt : number) {
        this.#ui.update(dt);
    }
}
