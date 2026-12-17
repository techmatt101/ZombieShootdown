import type { DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import { type ChunkEvent, type ChunkEventLog, CHUNK_EVENT_STRIDE } from 'apparatus/contract/world/chunkEvents';
import type { ZsMode } from '../../contract/game/ZsMode';
import type { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import { ZsFrameBuilder } from '../../sim/frame/ZsFrameBuilder';
import { ZsGame } from '../../sim/ZsGame';
import type { ZsSim } from './ZsSim';
import type { ZsSimFrame } from './ZsSimFrame';

export class LocalZsSim implements ZsSim {
    readonly game : ZsGame;
    readonly #builder = new ZsFrameBuilder();

    constructor(seed : number, mode : ZsMode, screenCentreX : number, screenCentreY : number) {
        this.game = new ZsGame(seed, mode, screenCentreX, screenCentreY);
    }

    step(input : ZsInputFrame, dt : number) {
        this.game.takeInput(input);
        this.game.update(dt);
    }

    buildFrame(frame : ZsSimFrame) {
        const builder = this.#builder;
        builder.build(this.game);
        const sprites = builder.sprites.record;
        frame.spriteNumbers = sprites.numbers;
        frame.spriteCount = sprites.count;
        frame.floorCells = builder.floors.cells;
        frame.floorCount = builder.floors.count;
        frame.hud = builder.hud.numbers;
        frame.light = builder.light;
    }

    buildDebug(into : DebugShapeList) {
        this.game.drawDebug(into);
    }

    entityAt(x : number, y : number) {
        return this.game.entityAt(x, y);
    }

    entityKind(id : number) {
        return this.game.entityKind(id);
    }

    setNoClip(isOn : boolean) {
        this.game.setNoClip(isOn);
    }

    movePlayerTo(x : number, y : number) {
        this.game.movePlayerTo(x, y);
    }

    takeControl(id : number) {
        this.game.takeControl(id);
    }

    zoomBy(amount : number) {
        this.game.camera.zoomBy(amount);
    }

    takeChunkEvents(into : ChunkEventLog) {
        const entries = this.game.chunks.events.entries;
        for (let i = 0; i < entries.length; i += CHUNK_EVENT_STRIDE) {
            into.record(entries[i] as ChunkEvent, entries[i + 1], entries[i + 2]);
        }
        this.game.chunks.events.clear();
    }

    eventCount() {
        return this.game.events.count;
    }

    eventNumbers() {
        return this.game.events.numbers;
    }

    clearEvents() {
        this.game.events.clear();
    }
}
