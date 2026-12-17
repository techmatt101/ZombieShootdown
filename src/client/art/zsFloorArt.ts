import { registerPiecework, type PieceJob } from 'apparatus/client/paint/piecework';
import type { PieceworkAsk } from 'apparatus/client/paint/paintMessages';
import { CHUNK_SIZE } from 'apparatus/contract/world/constants';
import { paintChunkColours, paintChunkNormals } from './paint/chunkTiles';
import { generateChunk } from '../../sim/world/generateChunk';
import type { ZsChunkData } from '../../contract/world/ZsChunkData';
import { ZsArt, atlasOf } from './zsArt';

export interface ZsFloorAsk {
    readonly seed : number;
    readonly cx : number;
    readonly cy : number;
    readonly tilesUrl : string;
    readonly tileNormalsUrl : string;
}

export function floorAsk(ask : ZsFloorAsk) : PieceworkAsk {
    return { art: ZsArt.FLOOR, data: ask };
}

enum FloorPiece {
    COLOURS,
    NORMALS,
    DONE,
}

class FloorWork implements PieceJob {
    readonly #ask : ZsFloorAsk;
    #next = FloorPiece.COLOURS;
    #colours : OffscreenCanvas | null = null;
    #normals : OffscreenCanvas | null = null;
    #chunk : ZsChunkData | null = null;

    constructor(ask : ZsFloorAsk) {
        this.#ask = ask;
    }

    get isDone() {
        return this.#next === FloorPiece.DONE;
    }

    get picture() : HTMLCanvasElement | null {
        return this.#colours as unknown as HTMLCanvasElement | null;
    }

    get plane() : HTMLCanvasElement | null {
        return this.#normals as unknown as HTMLCanvasElement | null;
    }

    paintNext() : boolean {
        const ask = this.#ask;
        const atlas = atlasOf(ask.tilesUrl, ask.tileNormalsUrl);
        if (this.#next === FloorPiece.COLOURS) {
            const colours = this.#colours = new OffscreenCanvas(CHUNK_SIZE, CHUNK_SIZE);
            const chunk = this.#chunk = generateChunk(ask.seed, ask.cx, ask.cy);
            paintChunkColours(colours, chunk, atlas);
            this.#next = FloorPiece.NORMALS;
            return true;
        }
        if (this.#next === FloorPiece.NORMALS) {
            const normals = this.#normals = new OffscreenCanvas(CHUNK_SIZE, CHUNK_SIZE);
            paintChunkNormals(normals, this.#chunk!, atlas);
            this.#next = FloorPiece.DONE;
            return true;
        }
        return false;
    }

    release() {
        this.#colours = null;
        this.#normals = null;
        this.#chunk = null;
    }
}

registerPiecework(ZsArt.FLOOR, (data) => new FloorWork(data as ZsFloorAsk));
