import type { FloorLooks } from 'apparatus/client/chunks/ChunkBitmaps';
import type { FloorAnswer, FloorSource } from 'apparatus/client/chunks/FloorSource';
import type { Painter } from 'apparatus/client/paint/Painter';
import { floorAsk } from '../art/zsFloorArt';

export interface ZsFloorLook {
    readonly seed : number;
    readonly cx : number;
    readonly cy : number;
}

export class ZsFloorLooks implements FloorLooks<ZsFloorLook> {
    readonly #seed : number;

    constructor(seed : number) {
        this.#seed = seed;
    }

    lookAt(cx : number, cy : number) : ZsFloorLook {
        return { seed: this.#seed, cx, cy };
    }

    isSame(a : ZsFloorLook, b : ZsFloorLook) : boolean {
        return a.seed === b.seed && a.cx === b.cx && a.cy === b.cy;
    }
}

export class ZsFloorSource implements FloorSource<ZsFloorLook> {
    readonly #painter : () => Painter;
    readonly #tilesUrl : string;
    readonly #tileNormalsUrl : string;

    constructor(painter : () => Painter, tilesUrl : string, tileNormalsUrl : string) {
        this.#painter = painter;
        this.#tilesUrl = tilesUrl;
        this.#tileNormalsUrl = tileNormalsUrl;
    }

    ask(look : ZsFloorLook, priority : number, answered : (answer : FloorAnswer) => void) : number {
        const ask = floorAsk({ seed: look.seed, cx: look.cx, cy: look.cy, tilesUrl: this.#tilesUrl, tileNormalsUrl: this.#tileNormalsUrl });
        return this.#painter().askPieces(ask, priority, (answer) => answered({ picture: answer.picture, plane: answer.plane, ms: answer.ms, error: answer.error }));
    }

    cancel(id : number) {
        this.#painter().cancel(id);
    }
}
