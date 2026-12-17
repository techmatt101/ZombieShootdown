import 'apparatus/dialect/prelude';
import './styles/style.css';
import { describeOnly } from 'apparatus/client/render/spriteCache';
import { BunnyTesterGame } from './client/BunnyTesterGame';
import { DebugTool } from './client/DebugTool';
import { InterfaceController } from './client/InterfaceController';
import { Game } from './client/Game';
import { Config } from './config';
import { GameMode, loadEngine } from './engine/Engine';
import { byId } from './lib/dom';

declare global {
    interface Window {
        game? : Game | BunnyTesterGame;
        debug? : DebugTool;
    }
}

export let ui! : InterfaceController;

let currentGame : Game | BunnyTesterGame | null = null;
let restartCurrentGame : (() => void) | null = null;

describeOnly();

window.addEventListener('load', () => {
    ui = new InterfaceController({
        startArcade: arcadeGameSetup,
        startDevLevel: devLevelSetup,
        startBunnyTest: bunnyTestSetup,
        restart: restartGame,
        mainMenu: returnToMenu,
    });
});

function worldSeed() {
    const seedParam = new URLSearchParams(location.search).get('seed');
    return seedParam === null ? Math.floor(Math.random() * 2 ** 32) : Number(seedParam) >>> 0;
}

function replaceCurrentGame(game : Game | BunnyTesterGame | null) {
    currentGame?.dispose();
    currentGame = game;
    if (Config.debug) {
        window.game = game ?? undefined;
        window.debug = game instanceof Game ? new DebugTool(game.engine, game) : undefined;
    }
}

function startGame(mode : GameMode) {
    const overlay = byId('overlay');
    overlay.textContent = 'Loading...';
    overlay.hidden = false;
    restartCurrentGame = () => startGame(mode);
    loadEngine()
        .then((engine) => {
            const game = new Game(engine, worldSeed(), mode);
            replaceCurrentGame(game);
            return game.load();
        })
        .catch((error : unknown) => showLoadFailure(overlay, error));
}

function showLoadFailure(overlay : HTMLElement, error : unknown) {
    overlay.textContent = error instanceof Error ? error.message : String(error);
    overlay.hidden = false;
    console.error(error);
}

function arcadeGameSetup() {
    startGame(GameMode.WAVES);
}

function devLevelSetup() {
    startGame(GameMode.AMBIENT);
}

function bunnyTestSetup() {
    restartCurrentGame = bunnyTestSetup;
    loadEngine()
        .then((engine) => {
            const game = new BunnyTesterGame(engine);
            replaceCurrentGame(game);
            return game.load();
        })
        .catch((error : unknown) => showLoadFailure(byId('overlay'), error));
}

function restartGame() {
    restartCurrentGame?.();
}

function returnToMenu() {
    replaceCurrentGame(null);
    restartCurrentGame = null;
    ui.showMenu();
}
