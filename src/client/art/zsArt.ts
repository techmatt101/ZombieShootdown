import { art } from 'apparatus/client/paint/artRegistry';
import { imageOf } from 'apparatus/client/paint/imageArt';
import { isDescribing, picture } from 'apparatus/client/render/spriteCache';
import type { PlaneSource, Texture } from 'apparatus/client/render/Texture';
import { paintDoor, TILE_SIZE } from '../../engine/sprites/doors';
import { FLASH_GLOW_SIZE, paintFlashGlow } from '../../engine/sprites/flashGlow';
import { BROKEN_GLASS_BRIGHTNESS, LAMP_COLOURS, LAMP_PIXELS, paintLantern } from '../../engine/sprites/lanterns';
import { SCONCE_PIXELS_LONG, SCONCE_PIXELS_WIDE, WALL_LIGHT_COLOURS, paintSconce } from '../../engine/sprites/sconces';
import { DOOR_SIDE_TOP } from '../../engine/textureIds';
import { normalMapOf } from '../../lib/spriteNormals';
import type { TextureSource } from '../../lib/Texture';
import { tileAtlasOf, type TileAtlas } from '../../world/tileAtlas';

export enum ZsArt {
    LANTERN = 'zs-lantern',
    SCONCE = 'zs-sconce',
    DOOR = 'zs-door',
    FLASH_GLOW = 'zs-flash-glow',
    SHEET_WITH_WORKED_OUT_NORMALS = 'zs-sheet-with-worked-out-normals',
    FLOOR = 'zs-floor',
}

const WHOLE_GLASS = 1;
const UNLIFTED = 0;

const atlases = new Map<string, TileAtlas>();

function asPicture(canvas : OffscreenCanvas) : HTMLCanvasElement {
    return canvas as unknown as HTMLCanvasElement;
}

function asPlane(canvas : OffscreenCanvas) : PlaneSource {
    return canvas as unknown as PlaneSource;
}

function withWorkedOutNormals(texture : Texture) : Texture {
    if (texture.plane === null && !isDescribing()) {
        texture.plane = asPlane(normalMapOf(texture.img as TextureSource));
    }
    return texture;
}

function glassBrightness(isBroken : boolean) {
    return isBroken ? BROKEN_GLASS_BRIGHTNESS : WHOLE_GLASS;
}

export function atlasOf(tilesUrl : string, tileNormalsUrl : string) : TileAtlas {
    const key = `${tilesUrl} ${tileNormalsUrl}`;
    let atlas = atlases.get(key);
    if (atlas === undefined) {
        atlas = tileAtlasOf(imageOf(tilesUrl), imageOf(tileNormalsUrl) as unknown as TextureSource);
        atlases.set(key, atlas);
    }
    return atlas;
}

export function doorSize(side : number, widthInTiles : number) {
    const length = widthInTiles * TILE_SIZE;
    return side === DOOR_SIDE_TOP ? { width: length, height: TILE_SIZE } : { width: TILE_SIZE, height: length };
}

export const lanternPicture = art(ZsArt.LANTERN, (colour : number, isBroken : boolean) => withWorkedOutNormals(
    picture(`zs lantern ${colour} ${isBroken}`, LAMP_PIXELS, LAMP_PIXELS, UNLIFTED,
        () => asPicture(paintLantern(LAMP_COLOURS[colour], glassBrightness(isBroken))))));

export const sconcePicture = art(ZsArt.SCONCE, (colour : number, isBroken : boolean) => withWorkedOutNormals(
    picture(`zs sconce ${colour} ${isBroken}`, SCONCE_PIXELS_LONG, SCONCE_PIXELS_WIDE, UNLIFTED,
        () => asPicture(paintSconce(WALL_LIGHT_COLOURS[colour], glassBrightness(isBroken))))));

export const flashGlowPicture = art(ZsArt.FLASH_GLOW, () =>
    picture('zs flash glow', FLASH_GLOW_SIZE, FLASH_GLOW_SIZE, UNLIFTED, () => asPicture(paintFlashGlow())));

export const doorPicture = art(ZsArt.DOOR, (tilesUrl : string, tileNormalsUrl : string, side : number, widthInTiles : number, isOpen : boolean) => {
    const { width, height } = doorSize(side, widthInTiles);
    const painted : { normals : OffscreenCanvas | null } = { normals: null };
    const texture = picture(`zs door ${side} ${widthInTiles} ${isOpen}`, width, height, UNLIFTED, () => {
        const door = paintDoor(atlasOf(tilesUrl, tileNormalsUrl), side, widthInTiles, isOpen);
        painted.normals = door.normals;
        return asPicture(door.colours);
    });
    if (painted.normals !== null && texture.plane === null) {
        texture.plane = asPlane(painted.normals);
    }
    return texture;
});

export const sheetWithWorkedOutNormalsPicture = art(ZsArt.SHEET_WITH_WORKED_OUT_NORMALS, (url : string, width : number, height : number) => {
    const texture = picture(`zs sheet ${url}`, width, height, UNLIFTED, () => {
        const canvas = new OffscreenCanvas(width, height);
        canvas.getContext('2d')?.drawImage(imageOf(url), 0, 0);
        return asPicture(canvas);
    });
    if (texture.plane === null && !isDescribing()) {
        texture.plane = asPlane(normalMapOf(imageOf(url) as unknown as TextureSource));
    }
    return texture;
});
