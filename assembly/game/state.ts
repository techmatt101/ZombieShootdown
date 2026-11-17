import { NO_ENTITY } from '../entities/store';
import { Random } from '../world/random';

export const MODE_WAVES: i32 = 0;
export const MODE_AMBIENT: i32 = 1;
export const MODE_BUNNIES: i32 = 2;

export class GameState {
    mode: i32 = MODE_WAVES;
    seed: i32 = 0;
    player: i32 = NO_ENTITY;
    torch: i32 = NO_ENTITY;
    gun: i32 = NO_ENTITY;
    muzzleFlash: i32 = NO_ENTITY;
    score: i32 = 0;
    wave: i32 = 0;
    zombiesLeftInWave: i32 = 0;
    isOver: bool = false;
    nearbyDoor: i32 = NO_ENTITY;
    controlled: i32 = NO_ENTITY;
    random: Random = new Random(1);
    time: f64 = 0;
}

export const game = new GameState();

export function resetGame(mode: i32, seed: i32): void {
    game.mode = mode;
    game.seed = seed;
    game.player = NO_ENTITY;
    game.torch = NO_ENTITY;
    game.gun = NO_ENTITY;
    game.muzzleFlash = NO_ENTITY;
    game.score = 0;
    game.wave = 0;
    game.zombiesLeftInWave = 0;
    game.isOver = false;
    game.nearbyDoor = NO_ENTITY;
    game.controlled = NO_ENTITY;
    game.random.seed(<u32>seed ^ 0x5bd1e995);
    game.time = 0;
}
