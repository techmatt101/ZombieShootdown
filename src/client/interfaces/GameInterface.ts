import type { IUI } from './IUI';
import { ZsNearbyDoor } from '../../contract/frame/ZsHud';
import { ZsMode } from '../../contract/game/ZsMode';
import { InputAction } from '../../lib/controllers/InputAction';
import type { InputState } from '../../lib/controllers/InputState';
import type { SoundController } from '../../lib/controllers/SoundController';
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
    readonly inputState : InputState;
    readonly sound : SoundController;
    readonly loop : { start() : void; pause() : void };
    readonly signal : AbortSignal;
}

const ZOOM_SPEED = 0.1;
const NOTHING_SELECTED = -1;
const ENTITY_KINDS = ['None', 'Player', 'Torch', 'Gun', 'Bullet', 'Muzzle Flash', 'Zombie', 'Dead Zombie', 'Lamp', 'Wall Light', 'Door', 'Bunny'];

export class GameInterface implements IUI {
    #game : PlayedGame;
    #paused = false;
    #lastHealth = 0;
    #overlayElement : HTMLElement;
    #selectedEntity = NOTHING_SELECTED;
    #clickedAt = { x: 0, y: 0 };


    constructor(game : PlayedGame) {
        this.#game = game;
        this.#overlayElement = byId('overlay');
        this.#overlayElement.hidden = true;

        window.addEventListener('keyup', (e : KeyboardEvent) => {
            if (e.code === 'Escape') {
                if (this.#paused) {
                    this.hide();
                    this.#game.sound.resumeAll();
                    this.#game.loop.start();
                    this.#paused = false;
                } else {
                    this.pause();
                    this.#game.loop.pause();
                    this.#game.sound.pauseAll();
                    this.#paused = true;
                }
            }
        }, { signal: game.signal });

        this.#game.canvas.element.addEventListener('mousedown', (e : MouseEvent) => {
            if (!e.ctrlKey) return;
            const world = this.#game.camera.screenToWorld({ x: e.offsetX, y: e.offsetY }, this.#clickedAt);
            this.#selectedEntity = this.#game.engine.exports.entityAt(world.x, world.y);
            if (this.#selectedEntity !== NOTHING_SELECTED) {
                console.log(`Selected ${this.#describeSelected()}`);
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
        if (this.#game.inputState.isKeyDown(InputAction.ZOOM_IN)) {
            this.#game.camera.zoomBy(ZOOM_SPEED * dt);
        }

        if (this.#game.inputState.isKeyDown(InputAction.ZOOM_OUT)) {
            this.#game.camera.zoomBy(-ZOOM_SPEED * dt);
        }
    }

    paint(ctx : CanvasRenderingContext2D) {
        ctx.font = '20pt visitor';
        ctx.fillStyle = '#fff';

        const lineHeight = 25, margin = 20;
        let line = 1;

        const engine = this.#game.engine;
        const health = engine.playerHealth;
        if (this.#lastHealth !== health) {
            ctx.fillStyle = '#f00';
            this.#lastHealth = health;
        }
        ctx.fillText(`Health: ${health}`, margin, this.#game.canvas.height - lineHeight * line++);

        ctx.fillStyle = '#fff';

        ctx.fillText(`Score: ${engine.score}`, margin, this.#game.canvas.height - lineHeight * line++);
        if (this.#game.mode === ZsMode.WAVES) {
            ctx.fillText(`Wave: ${engine.wave}`, margin, this.#game.canvas.height - lineHeight * line++);
        }

        const nearbyDoor = engine.nearbyDoor;
        if (nearbyDoor !== ZsNearbyDoor.NONE) {
            const doorAction = nearbyDoor === ZsNearbyDoor.OPEN ? 'close' : 'open';
            ctx.textAlign = 'center';
            ctx.fillText(`E: ${doorAction} door`, this.#game.canvas.width / 2, this.#game.canvas.height - lineHeight);
            ctx.textAlign = 'start';
        }
    }

    drawDebug(ctx : CanvasRenderingContext2D) {
        if (this.#selectedEntity === NOTHING_SELECTED) return;
        ctx.fillStyle = '#fff';
        ctx.font = '10pt visitor';
        ctx.fillText(this.#describeSelected(), 5, 10);
    }

    #describeSelected() {
        const kind = this.#game.engine.exports.entityKind(this.#selectedEntity);
        return `ID: ${this.#selectedEntity} Type: ${ENTITY_KINDS[kind] ?? kind}`;
    }
}
