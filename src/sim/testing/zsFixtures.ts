import { Entity } from 'apparatus/sim/core/Entity';
import { TopDownLevel } from 'apparatus/sim/core/level/TopDownLevel';
import { Systems } from 'apparatus/sim/core/Systems';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { Camera } from 'apparatus/sim/view/Camera';
import { StaticChunkSource } from 'apparatus/sim/world/StaticChunkSource';
import { TileMap } from 'apparatus/sim/world/TileMap';
import { asciiChunks } from 'apparatus/mapgen/sim/asciiChunks';
import { TILE_SIZE } from 'apparatus/contract/world/constants';
import { ZsChunkData } from '../../contract/world/ZsChunkData';
import { generateChunk } from '../world/generateChunk';

export const SCREEN_CENTRE_X = 600;
export const SCREEN_CENTRE_Y = 300;

export function chunksFromRows(rows : string[]) : StaticChunkSource<ZsChunkData> {
    const source = new StaticChunkSource<ZsChunkData>();
    const chunks = asciiChunks(rows);
    for (let i = 0; i < chunks.length; i++) source.load(Object.assign(new ZsChunkData(), chunks[i]));
    return source;
}

export function generatedChunk(seed : number, cx : number, cy : number) : ZsChunkData {
    return generateChunk(seed, cx, cy);
}

export function generatedChunks(seed : number, radiusInChunks : number) : StaticChunkSource<ZsChunkData> {
    const source = new StaticChunkSource<ZsChunkData>();
    for (let cy = -radiusInChunks; cy <= radiusInChunks; cy++) {
        for (let cx = -radiusInChunks; cx <= radiusInChunks; cx++) source.load(generatedChunk(seed, cx, cy));
    }
    return source;
}

export function openRows(size : number) : string[] {
    const rows : string[] = [];
    for (let i = 0; i < size; i++) rows.push('.'.repeat(size));
    return rows;
}

export function openRoom(size : number) : string[] {
    const rows : string[] = ['#'.repeat(size)];
    for (let i = 1; i < size - 1; i++) rows.push(`#${'.'.repeat(size - 2)}#`);
    rows.push('#'.repeat(size));
    return rows;
}

export function tileCentre(tile : number) : number {
    return (tile + 0.5) * TILE_SIZE;
}

export class LevelFixture {
    readonly chunks : StaticChunkSource<ZsChunkData>;
    readonly tileMap : TileMap<ZsChunkData>;
    readonly camera : Camera = new Camera(new Vector(SCREEN_CENTRE_X, SCREEN_CENTRE_Y));
    readonly systems : Systems<Entity> = new Systems<Entity>();
    readonly level : TopDownLevel<ZsChunkData>;

    constructor(chunks : StaticChunkSource<ZsChunkData>) {
        this.chunks = chunks;
        this.tileMap = new TileMap<ZsChunkData>(chunks);
        this.level = new TopDownLevel<ZsChunkData>(chunks, this.tileMap, this.camera, this.systems);
    }

    load(chunk : ZsChunkData) : ZsChunkData {
        return this.chunks.load(chunk);
    }

    unload(cx : number, cy : number) : void {
        this.chunks.unload(cx, cy);
    }

    activeOf(kind : number) : Entity[] {
        return activeOf(this.level.getEntities(), kind);
    }

    countOf(kind : number) : number {
        return countOf(this.level.getEntities(), kind);
    }
}

export function levelOn(chunks : StaticChunkSource<ZsChunkData> = new StaticChunkSource<ZsChunkData>()) : LevelFixture {
    return new LevelFixture(chunks);
}

export function activeOf(entities : Entity[], kind : number) : Entity[] {
    const found : Entity[] = [];
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === kind && entities[i].active) found.push(entities[i]);
    }
    return found;
}

export function countOf(entities : Entity[], kind : number) : number {
    let count = 0;
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === kind) count++;
    }
    return count;
}
