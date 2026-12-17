import 'apparatus/dialect/prelude';
import './styles/style.css';
import { describeOnly } from 'apparatus/client/render/spriteCache';
import { ApparatusGame } from './client/apparatus/ApparatusGame';
import { BunnyBench } from './client/bench/BunnyBench';
import { DebugTool } from './client/DebugTool';
import { InterfaceController } from './client/InterfaceController';
import { Config } from './config';
import { AudioMixer } from 'apparatus/client/audio/AudioMixer';
import { MixedSound, SILENCE, ZS_SOUND, type GameSound } from './client/zsSound';
import { byId } from './lib/dom';
import { ZsMode } from './contract/game/ZsMode';
import { LocalZsSim } from './client/sim/LocalZsSim';
import type { ZsSim } from './client/sim/ZsSim';
import { WasmZsSim, loadSimExports } from './client/sim/WasmZsSim';

declare global {
    interface Window {
        game? : ApparatusGame | BunnyBench;
        debug? : DebugTool;
    }
}

export let ui! : InterfaceController;

let currentGame : ApparatusGame | BunnyBench | null = null;
let restartCurrentGame : (() => void) | null = null;

describeOnly();

const sound : GameSound = Config.sound ? new MixedSound(new AudioMixer(ZS_SOUND)) : SILENCE;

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

function replaceCurrentGame(game : ApparatusGame | BunnyBench | null) {
    currentGame?.dispose();
    currentGame = game;
    if (Config.debug) {
        window.game = game ?? undefined;
        window.debug = game instanceof ApparatusGame ? new DebugTool(game.debugCommands, game) : undefined;
    }
}

const SIM_AS_TYPESCRIPT = 'typescript';

function isSimRunAsTypeScript() {
    return new URLSearchParams(location.search).get('sim') === SIM_AS_TYPESCRIPT;
}

async function wasmSim(seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) : Promise<ZsSim> {
    return new WasmZsSim(await loadSimExports(), seed, mode, screenCentreX, screenCentreY);
}

function localSim(seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) : Promise<ZsSim> {
    return Promise.resolve(new LocalZsSim(seed, mode, screenCentreX, screenCentreY));
}

function startGame(mode : ZsMode) {
    const overlay = byId('overlay');
    overlay.textContent = 'Loading...';
    overlay.hidden = false;
    restartCurrentGame = () => startGame(mode);
    const game = new ApparatusGame(isSimRunAsTypeScript() ? localSim : wasmSim, worldSeed(), mode, sound);
    replaceCurrentGame(game);
    game.load().catch((error : unknown) => showLoadFailure(overlay, error));
}

function showLoadFailure(overlay : HTMLElement, error : unknown) {
    overlay.textContent = error instanceof Error ? error.message : String(error);
    overlay.hidden = false;
    console.error(error);
}

function arcadeGameSetup() {
    startGame(ZsMode.WAVES);
}

function devLevelSetup() {
    startGame(ZsMode.AMBIENT);
}

function bunnyTestSetup() {
    restartCurrentGame = bunnyTestSetup;
    const bench = new BunnyBench();
    replaceCurrentGame(bench);
    bench.load().catch((error : unknown) => showLoadFailure(byId('overlay'), error));
}

function restartGame() {
    restartCurrentGame?.();
}

function returnToMenu() {
    replaceCurrentGame(null);
    restartCurrentGame = null;
    ui.showMenu();
}
