import { EngineArt, imagePictures } from 'apparatus/client/paint/artRegistry';
import type { ImageFrame } from 'apparatus/client/paint/imageArt';
import { pictureRequest, type PlainValue } from 'apparatus/client/paint/PictureRequest';
import type { Texture } from 'apparatus/client/render/Texture';
import type { Engine } from '../../engine/Engine';
import {
    DOOR_SIDE_LEFT, DOOR_SIDE_TOP, MAX_CHUNKS, MAX_DOOR_WIDTH, MIN_DOOR_WIDTH, TEXTURE_BUNNY, TEXTURE_FLASH_GLOW, TEXTURE_LAMP_BROKEN, TEXTURE_LAMP_LIT,
    TEXTURE_PLAYER, TEXTURE_WALL_LIGHT_BROKEN, TEXTURE_WALL_LIGHT_LIT, TEXTURE_ZOMBIE, TEXTURE_ZOMBIE_DEATH, TEXTURE_ZOMBIE_EYES, chunkTextureId, doorTextureId,
} from '../../engine/textureIds';
import { LAMP_COLOURS } from '../../engine/sprites/lanterns';
import { WALL_LIGHT_COLOURS } from '../../engine/sprites/sconces';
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
}

export const GAME_IMAGES : readonly GameImage[] = [
    GameImage.PLAYER, GameImage.PLAYER_NORMALS, GameImage.ZOMBIE, GameImage.ZOMBIE_NORMALS, GameImage.ZOMBIE_EYES, GameImage.ZOMBIE_DEATH,
    GameImage.TILES, GameImage.TILE_NORMALS,
];

export type ImageSizes = Readonly<Record<GameImage, ImageSize>>;

const CHUNK_PIXELS = 672;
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

function register(pictures : SpritePictures, engine : Engine | null, id : number, described : DescribedPicture, hasNormals : boolean) {
    pictures.describe(id, described);
    engine?.registerTexture(id, described.texture.width, described.texture.height, hasNormals);
}

export function describeGameSprites(pictures : SpritePictures, engine : Engine | null, sizes : ImageSizes) {
    const url = imageUrl;
    register(pictures, engine, TEXTURE_PLAYER, wholeImage(url(GameImage.PLAYER), sizes[GameImage.PLAYER], url(GameImage.PLAYER_NORMALS)), true);
    register(pictures, engine, TEXTURE_ZOMBIE, wholeImage(url(GameImage.ZOMBIE), sizes[GameImage.ZOMBIE], url(GameImage.ZOMBIE_NORMALS)), true);
    register(pictures, engine, TEXTURE_ZOMBIE_EYES, wholeImage(url(GameImage.ZOMBIE_EYES), sizes[GameImage.ZOMBIE_EYES], NO_PLANE), false);
    const death = sizes[GameImage.ZOMBIE_DEATH], deathUrl = url(GameImage.ZOMBIE_DEATH);
    register(pictures, engine, TEXTURE_ZOMBIE_DEATH, made(ZsArt.SHEET_WITH_WORKED_OUT_NORMALS, [deathUrl, death.width, death.height],
        sheetWithWorkedOutNormalsPicture(deathUrl, death.width, death.height)), true);
    register(pictures, engine, TEXTURE_FLASH_GLOW, made(ZsArt.FLASH_GLOW, [], flashGlowPicture()), false);
    for (let i = 0; i < LAMP_COLOURS.length; i++) {
        register(pictures, engine, TEXTURE_LAMP_LIT + i, made(ZsArt.LANTERN, [i, false], lanternPicture(i, false)), true);
        register(pictures, engine, TEXTURE_LAMP_BROKEN + i, made(ZsArt.LANTERN, [i, true], lanternPicture(i, true)), true);
    }
    for (let i = 0; i < WALL_LIGHT_COLOURS.length; i++) {
        register(pictures, engine, TEXTURE_WALL_LIGHT_LIT + i, made(ZsArt.SCONCE, [i, false], sconcePicture(i, false)), true);
        register(pictures, engine, TEXTURE_WALL_LIGHT_BROKEN + i, made(ZsArt.SCONCE, [i, true], sconcePicture(i, true)), true);
    }
    const tilesUrl = url(GameImage.TILES), tileNormalsUrl = url(GameImage.TILE_NORMALS);
    const sides = [DOOR_SIDE_TOP, DOOR_SIDE_LEFT];
    for (let s = 0; s < sides.length; s++) {
        for (let width = MIN_DOOR_WIDTH; width <= MAX_DOOR_WIDTH; width++) {
            for (let open = 0; open < 2; open++) {
                const isOpen = open === 1;
                register(pictures, engine, doorTextureId(sides[s], width, isOpen), made(ZsArt.DOOR, [tilesUrl, tileNormalsUrl, sides[s], width, isOpen],
                    doorPicture(tilesUrl, tileNormalsUrl, sides[s], width, isOpen)), true);
            }
        }
    }
    for (let slot = 0; slot < MAX_CHUNKS && engine !== null; slot++) {
        engine.registerTexture(chunkTextureId(slot), CHUNK_PIXELS, CHUNK_PIXELS, true);
    }
}

export function describeBunny(pictures : SpritePictures, engine : Engine, url : string, size : ImageSize) {
    register(pictures, engine, TEXTURE_BUNNY, wholeImage(url, size, NO_PLANE), false);
}
