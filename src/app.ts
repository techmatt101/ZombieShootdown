import 'apparatus/dialect/prelude';
import './styles/style.css';
import { describeOnly } from 'apparatus/client/render/spriteCache';
import { ApparatusGame } from './client/apparatus/ApparatusGame';
import { BunnyTesterGame } from './client/BunnyTesterGame';
import { type DebugCommands, DebugTool } from './client/DebugTool';
import { InterfaceController } from './client/InterfaceController';
import { Game } from './client/Game';
import { Config } from './config';
import { GameMode, loadEngine } from './engine/Engine';
import { byId } from './lib/dom';
import type { ZsMode } from './contract/game/ZsMode';
import { LocalZsSim } from './client/sim/LocalZsSim';
import type { ZsSim } from './client/sim/ZsSim';
import { WasmZsSim, loadSimExports } from './client/sim/WasmZsSim';

declare global {
    interface Window {
        game? : Game | ApparatusGame | BunnyTesterGame;
        debug? : DebugTool;
    }
}

export let ui! : InterfaceController;

let currentGame : Game | ApparatusGame | BunnyTesterGame | null = null;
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

function replaceCurrentGame(game : Game | ApparatusGame | BunnyTesterGame | null) {
    currentGame?.dispose();
    currentGame = game;
    if (Config.debug) {
        window.game = game ?? undefined;
        window.debug = game instanceof Game ? new DebugTool(oldEngineCommands(game), game)
            : game instanceof ApparatusGame ? new DebugTool(game.debugCommands, game) : undefined;
    }
}

function oldEngineCommands(game : Game) : DebugCommands {
    const exports = game.engine.exports;
    return {
        setNoClip: (isOn) => exports.setNoClip(isOn ? 1 : 0),
        entityAt: (x, y) => exports.entityAt(x, y),
        takeControl: (entity) => exports.takeControl(entity),
        movePlayerTo: (x, y) => exports.movePlayerTo(x, y),
    };
}

enum SimChoice {
    OLD_ENGINE = 'engine',
    APPARATUS = 'apparatus',
    APPARATUS_AS_TYPESCRIPT = 'apparatus-ts',
}

function simChoice() : SimChoice {
    const sim = new URLSearchParams(location.search).get('sim');
    if (sim === SimChoice.APPARATUS) return SimChoice.APPARATUS;
    if (sim === SimChoice.APPARATUS_AS_TYPESCRIPT) return SimChoice.APPARATUS_AS_TYPESCRIPT;
    return SimChoice.OLD_ENGINE;
}

async function wasmSim(seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) : Promise<ZsSim> {
    return new WasmZsSim(await loadSimExports(), seed, mode, screenCentreX, screenCentreY);
}

function localSim(seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) : Promise<ZsSim> {
    return Promise.resolve(new LocalZsSim(seed, mode, screenCentreX, screenCentreY));
}

function startGame(mode : GameMode) {
    const overlay = byId('overlay');
    overlay.textContent = 'Loading...';
    overlay.hidden = false;
    restartCurrentGame = () => startGame(mode);
    const choice = simChoice();
    if (choice !== SimChoice.OLD_ENGINE) {
        const game = new ApparatusGame(choice === SimChoice.APPARATUS ? wasmSim : localSim, worldSeed(), mode);
        replaceCurrentGame(game);
        game.load().catch((error : unknown) => showLoadFailure(overlay, error));
        return;
    }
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
