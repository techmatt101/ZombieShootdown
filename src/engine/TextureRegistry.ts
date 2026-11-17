import type { Engine } from './Engine';
import {
    DOOR_SIDE_LEFT, DOOR_SIDE_TOP, MAX_CHUNKS, MAX_DOOR_WIDTH, MAX_TEXTURES, MIN_DOOR_WIDTH, TEXTURE_FLASH_GLOW, TEXTURE_LAMP_BROKEN, TEXTURE_LAMP_LIT,
    TEXTURE_PLAYER, TEXTURE_WALL_LIGHT_BROKEN, TEXTURE_WALL_LIGHT_LIT, TEXTURE_ZOMBIE, TEXTURE_ZOMBIE_DEATH, TEXTURE_ZOMBIE_EYES, chunkTextureId, doorTextureId,
} from './textureIds';
import { paintFlashGlow } from './sprites/flashGlow';
import { BROKEN_GLASS_BRIGHTNESS, LAMP_COLOURS, paintLantern } from './sprites/lanterns';
import { WALL_LIGHT_COLOURS, paintSconce } from './sprites/sconces';
import { paintDoor } from './sprites/doors';
import { loadImage } from '../lib/assets';
import { normalMapOf } from '../lib/spriteNormals';
import type { TextureSource } from '../lib/Texture';
import type { TileAtlas } from '../world/tileAtlas';

const CHUNK_PIXELS = 672;
const WHOLE_GLASS = 1;

export interface TextureLookup {
    sourceOf(id : number) : TextureSource | null;
    normalsOf(id : number) : TextureSource | null;
}

export class TextureRegistry implements TextureLookup {
    #sources : (TextureSource | null)[] = Array.from({ length: MAX_TEXTURES }, () => null);
    #normals : (TextureSource | null)[] = Array.from({ length: MAX_TEXTURES }, () => null);

    sourceOf(id : number) {
        return id < 0 ? null : this.#sources[id];
    }

    normalsOf(id : number) {
        return id < 0 ? null : this.#normals[id];
    }

    set(id : number, source : TextureSource, normals : TextureSource | null) {
        this.#sources[id] = source;
        this.#normals[id] = normals;
    }

    take(id : number) {
        const source = this.#sources[id], normals = this.#normals[id];
        this.#sources[id] = null;
        this.#normals[id] = null;
        return { source, normals };
    }
}

function register(registry : TextureRegistry, engine : Engine, id : number, source : TextureSource, normals : TextureSource | null) {
    registry.set(id, source, normals);
    engine.registerTexture(id, source.width, source.height, normals !== null);
}

function registerGeneratedNormals(registry : TextureRegistry, engine : Engine, id : number, source : TextureSource) {
    register(registry, engine, id, source, normalMapOf(source));
}

export async function loadGameTextures(registry : TextureRegistry, engine : Engine, atlas : TileAtlas) {
    const [player, playerNormals, zombie, zombieNormals, zombieEyes, death] = await Promise.all([
        loadImage('player'), loadImage('player_n'), loadImage('zombie'), loadImage('zombie_n'), loadImage('zombie_e'), loadImage('zombie-death'),
    ]);
    register(registry, engine, TEXTURE_PLAYER, player, playerNormals);
    register(registry, engine, TEXTURE_ZOMBIE, zombie, zombieNormals);
    register(registry, engine, TEXTURE_ZOMBIE_EYES, zombieEyes, null);
    registerGeneratedNormals(registry, engine, TEXTURE_ZOMBIE_DEATH, death);
    register(registry, engine, TEXTURE_FLASH_GLOW, paintFlashGlow(), null);
    for (let i = 0; i < LAMP_COLOURS.length; i++) {
        registerGeneratedNormals(registry, engine, TEXTURE_LAMP_LIT + i, paintLantern(LAMP_COLOURS[i], WHOLE_GLASS));
        registerGeneratedNormals(registry, engine, TEXTURE_LAMP_BROKEN + i, paintLantern(LAMP_COLOURS[i], BROKEN_GLASS_BRIGHTNESS));
    }
    for (let i = 0; i < WALL_LIGHT_COLOURS.length; i++) {
        registerGeneratedNormals(registry, engine, TEXTURE_WALL_LIGHT_LIT + i, paintSconce(WALL_LIGHT_COLOURS[i], WHOLE_GLASS));
        registerGeneratedNormals(registry, engine, TEXTURE_WALL_LIGHT_BROKEN + i, paintSconce(WALL_LIGHT_COLOURS[i], BROKEN_GLASS_BRIGHTNESS));
    }
    const sides = [DOOR_SIDE_TOP, DOOR_SIDE_LEFT];
    for (let s = 0; s < sides.length; s++) {
        for (let width = MIN_DOOR_WIDTH; width <= MAX_DOOR_WIDTH; width++) {
            for (let open = 0; open < 2; open++) {
                const door = paintDoor(atlas, sides[s], width, open === 1);
                register(registry, engine, doorTextureId(sides[s], width, open === 1), door.colours, door.normals);
            }
        }
    }
    for (let slot = 0; slot < MAX_CHUNKS; slot++) {
        engine.registerTexture(chunkTextureId(slot), CHUNK_PIXELS, CHUNK_PIXELS, true);
    }
}
