import { EngineArt, imagePictures } from 'apparatus/client/paint/artRegistry';
import type { ImageFrame } from 'apparatus/client/paint/imageArt';
import { pictureRequest, type PlainValue } from 'apparatus/client/paint/PictureRequest';
import type { Texture } from 'apparatus/client/render/Texture';
import { DOOR_SIDE_LEFT, DOOR_SIDE_TOP, MAX_DOOR_WIDTH, MIN_DOOR_WIDTH, ZsTexture, doorTexture } from '../../contract/sprites/zsSprites';
import { LAMP_COLOURS } from './paint/lanterns';
import { WALL_LIGHT_COLOURS } from './paint/sconces';
import type { DescribedPicture, SpritePictures } from '../render/SpritePictures';
import { ZsArt, doorPicture, flashGlowPicture, lanternPicture, sconcePicture, sheetWithWorkedOutNormalsPicture } from './zsArt';

export interface ImageSize {
    readonly width : number;
    readonly height : number;
}

export enum GameImage {
    PLAYER = 'player',
    PLAYER_NORMALS = 'player_n',
    ZOMBIE = 'zombie',
    ZOMBIE_NORMALS = 'zombie_n',
    ZOMBIE_EYES = 'zombie_e',
    ZOMBIE_DEATH = 'zombie-death',
    TILES = 'tiles',
    TILE_NORMALS = 'tiles_n',
    CROSSHAIR = 'crosshair',
}

export const GAME_IMAGES : readonly GameImage[] = [
    GameImage.PLAYER, GameImage.PLAYER_NORMALS, GameImage.ZOMBIE, GameImage.ZOMBIE_NORMALS, GameImage.ZOMBIE_EYES, GameImage.ZOMBIE_DEATH,
    GameImage.TILES, GameImage.TILE_NORMALS, GameImage.CROSSHAIR,
];

export type ImageSizes = Readonly<Record<GameImage, ImageSize>>;

const NO_PLANE = null;

export function imageUrl(image : string) {
    return new URL(`assets/img/${image}.png`, document.baseURI).href;
}

export function gameImageUrls() : string[] {
    const urls : string[] = [];
    for (let i = 0; i < GAME_IMAGES.length; i++) {
        urls.push(imageUrl(GAME_IMAGES[i]));
    }
    return urls;
}

export function wholeImage(url : string, size : ImageSize, planeUrl : string | null) : DescribedPicture {
    const frames : ImageFrame[] = [[0, 0, size.width, size.height]];
    const args : PlainValue[] = planeUrl === null ? [url, frames] : [url, frames, planeUrl];
    return { texture: imagePictures(url, frames, planeUrl)[0], request: pictureRequest(EngineArt.IMAGE, args) };
}

function made(art : ZsArt, args : PlainValue[], texture : Texture) : DescribedPicture {
    return { texture, request: pictureRequest(art, args) };
}

export function describeGameSprites(pictures : SpritePictures, sizes : ImageSizes) {
    const url = imageUrl;
    pictures.describe(ZsTexture.PLAYER, wholeImage(url(GameImage.PLAYER), sizes[GameImage.PLAYER], url(GameImage.PLAYER_NORMALS)));
    pictures.describe(ZsTexture.ZOMBIE, wholeImage(url(GameImage.ZOMBIE), sizes[GameImage.ZOMBIE], url(GameImage.ZOMBIE_NORMALS)));
    pictures.describe(ZsTexture.ZOMBIE_EYES, wholeImage(url(GameImage.ZOMBIE_EYES), sizes[GameImage.ZOMBIE_EYES], NO_PLANE));
    const death = sizes[GameImage.ZOMBIE_DEATH], deathUrl = url(GameImage.ZOMBIE_DEATH);
    pictures.describe(ZsTexture.ZOMBIE_DEATH, made(ZsArt.SHEET_WITH_WORKED_OUT_NORMALS, [deathUrl, death.width, death.height],
        sheetWithWorkedOutNormalsPicture(deathUrl, death.width, death.height)));
    pictures.describe(ZsTexture.CROSSHAIR, wholeImage(url(GameImage.CROSSHAIR), sizes[GameImage.CROSSHAIR], NO_PLANE));
    pictures.describe(ZsTexture.FLASH_GLOW, made(ZsArt.FLASH_GLOW, [], flashGlowPicture()));
    for (let i = 0; i < LAMP_COLOURS.length; i++) {
        pictures.describe(ZsTexture.LAMP_LIT + i, made(ZsArt.LANTERN, [i, false], lanternPicture(i, false)));
        pictures.describe(ZsTexture.LAMP_BROKEN + i, made(ZsArt.LANTERN, [i, true], lanternPicture(i, true)));
    }
    for (let i = 0; i < WALL_LIGHT_COLOURS.length; i++) {
        pictures.describe(ZsTexture.WALL_LIGHT_LIT + i, made(ZsArt.SCONCE, [i, false], sconcePicture(i, false)));
        pictures.describe(ZsTexture.WALL_LIGHT_BROKEN + i, made(ZsArt.SCONCE, [i, true], sconcePicture(i, true)));
    }
    const tilesUrl = url(GameImage.TILES), tileNormalsUrl = url(GameImage.TILE_NORMALS);
    const sides = [DOOR_SIDE_TOP, DOOR_SIDE_LEFT];
    for (let s = 0; s < sides.length; s++) {
        for (let width = MIN_DOOR_WIDTH; width <= MAX_DOOR_WIDTH; width++) {
            for (let open = 0; open < 2; open++) {
                const isOpen = open === 1;
                pictures.describe(doorTexture(sides[s], width, isOpen), made(ZsArt.DOOR, [tilesUrl, tileNormalsUrl, sides[s], width, isOpen],
                    doorPicture(tilesUrl, tileNormalsUrl, sides[s], width, isOpen)));
            }
        }
    }
}
