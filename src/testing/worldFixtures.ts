import type { TileAtlas } from '../client/art/paint/tileAtlas';

export function fakeTileAtlas() : TileAtlas {
    const turnedNormals : CanvasImageSource[] = [];
    for (let quarterTurns = 0; quarterTurns < 4; quarterTurns++) {
        turnedNormals.push({ name: 'normals', quarterTurns } as unknown as CanvasImageSource);
    }
    return { colours: { name: 'colours' } as unknown as CanvasImageSource, turnedNormals };
}
