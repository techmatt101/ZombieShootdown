import type { IUI } from './IUI';
import { ZsNearbyDoor } from '../../contract/frame/ZsHud';
import { ZsMode } from '../../contract/game/ZsMode';
import { PageAction } from '../input/ZsPageInput';
import type { GameSound } from '../zsSound';
import type { Canvas } from '../../lib/Canvas';
import type { IVector } from '../../lib/geometry/IVector';
import { byId } from '../../lib/dom';

export interface PlayedGame {
    readonly engine : {
        readonly score : number;
        readonly wave : number;
        readonly playerHealth : number;
        readonly nearbyDoor : ZsNearbyDoor;
        readonly exports : { entityAt(x : number, y : number) : number; entityKind(id : number) : number };
    };
    readonly mode : ZsMode;
    readonly canvas : Canvas;
    readonly camera : { screenToWorld(screen : IVector, out : IVector) : IVector; zoomBy(amount : number) : void };
    readonly input : { isHeld(action : number) : boolean };
    readonly sound : GameSound;
    readonly loop : { start() : void; pause() : void };
    readonly signal : AbortSignal;
}

const ZOOM_SPEED = 0.1;
const NOTHING_SELECTED = -1;
const ENTITY_KINDS = ['None', 'Player', 'Torch', 'Gun', 'Bullet', 'Muzzle Flash', 'Zombie', 'Dead Zombie', 'Lamp', 'Wall Light', 'Door', 'Bunny'];

const HURT = 'hurt';
const NOT_SHOWN = Number.NaN;

enum DoorPrompt {
    NONE,
    OPEN,
    CLOSE,
}

const DOOR_PROMPTS = ['', 'E: open door', 'E: close door'];

export class GameInterface implements IUI {
    #game : PlayedGame;
    #paused = false;
    #lastHealth = 0;
    #overlayElement : HTMLElement;
    #selectedEntity = NOTHING_SELECTED;
    #clickedAt = { x: 0, y: 0 };
    readonly #health : HTMLElement;
    readonly #score : HTMLElement;
    readonly #wave : HTMLElement;
    readonly #door : HTMLElement;
    readonly #selected : HTMLElement;
    #shownHealth = NOT_SHOWN;
    #shownScore = NOT_SHOWN;
    #shownWave = NOT_SHOWN;
    #isHurtShown = false;
    #shownDoor = DoorPrompt.NONE;


    constructor(game : PlayedGame) {
        this.#game = game;
        this.#overlayElement = byId('overlay');
        this.#overlayElement.hidden = true;
        this.#health = byId('hud-health');
        this.#score = byId('hud-score');
        this.#wave = byId('hud-wave');
        this.#door = byId('hud-door');
        this.#selected = byId('hud-selected');
        this.#wave.hidden = game.mode !== ZsMode.WAVES;
        this.#door.hidden = true;
        this.#selected.hidden = true;
        byId('hud').hidden = false;

        window.addEventListener('keyup', (e : KeyboardEvent) => {
            if (e.code === 'Escape') {
                if (this.#paused) {
                    this.hide();
                    this.#game.sound.resume();
                    this.#game.loop.start();
                    this.#paused = false;
                } else {
                    this.pause();
                    this.#game.loop.pause();
                    this.#game.sound.suspend();
                    this.#paused = true;
                }
            }
        }, { signal: game.signal });

        this.#game.canvas.element.addEventListener('mousedown', (e : MouseEvent) => {
            if (!e.ctrlKey) return;
            const world = this.#game.camera.screenToWorld({ x: e.offsetX, y: e.offsetY }, this.#clickedAt);
            this.#selectedEntity = this.#game.engine.exports.entityAt(world.x, world.y);
            if (this.#selectedEntity !== NOTHING_SELECTED) {
                this.#selected.textContent = this.#describeSelected();
                console.log(`Selected ${this.#selected.textContent}`);
            }
        }, { signal: game.signal });
    }

    pause() {
        this.#overlayElement.hidden = false;
        this.#overlayElement.innerHTML = 'Paused';
    }

    hide() {
        this.#overlayElement.hidden = true;
    }

    update(dt : number) {
        if (this.#game.input.isHeld(PageAction.ZOOM_IN)) {
            this.#game.camera.zoomBy(ZOOM_SPEED * dt);
        }

        if (this.#game.input.isHeld(PageAction.ZOOM_OUT)) {
            this.#game.camera.zoomBy(-ZOOM_SPEED * dt);
        }
    }

    present(isDebugViewOn : boolean) {
        const engine = this.#game.engine;
        const health = engine.playerHealth;
        const isHurt = this.#lastHealth !== health;
        this.#lastHealth = health;
        if (isHurt !== this.#isHurtShown) {
            this.#isHurtShown = isHurt;
            this.#health.classList.toggle(HURT, isHurt);
        }
        if (health !== this.#shownHealth) {
            this.#shownHealth = health;
            this.#health.textContent = `Health: ${health}`;
        }
        const score = engine.score;
        if (score !== this.#shownScore) {
            this.#shownScore = score;
            this.#score.textContent = `Score: ${score}`;
        }
        const wave = engine.wave;
        if (this.#game.mode === ZsMode.WAVES && wave !== this.#shownWave) {
            this.#shownWave = wave;
            this.#wave.textContent = `Wave: ${wave}`;
        }
        this.#showDoor(this.#doorPrompt(engine.nearbyDoor));
        this.#selected.hidden = !isDebugViewOn || this.#selectedEntity === NOTHING_SELECTED;
    }

    #doorPrompt(nearbyDoor : ZsNearbyDoor) {
        if (nearbyDoor === ZsNearbyDoor.NONE) return DoorPrompt.NONE;
        return nearbyDoor === ZsNearbyDoor.OPEN ? DoorPrompt.CLOSE : DoorPrompt.OPEN;
    }

    #showDoor(prompt : DoorPrompt) {
        if (prompt === this.#shownDoor) return;
        this.#shownDoor = prompt;
        this.#door.hidden = prompt === DoorPrompt.NONE;
        this.#door.textContent = DOOR_PROMPTS[prompt];
    }

    #describeSelected() {
        const kind = this.#game.engine.exports.entityKind(this.#selectedEntity);
        return `ID: ${this.#selectedEntity} Type: ${ENTITY_KINDS[kind] ?? kind}`;
    }
}
