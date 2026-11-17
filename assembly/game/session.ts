import { CHUNK_SIZE } from '../world/constants';
import { pickSpawnPoint, pickedX, pickedY } from '../world/openFloor';
import { flushRemovals, moveTo } from '../entities/store';
import { clearPath } from '../entities/components';
import { spawnGun, spawnMuzzleFlash, spawnPlayer, spawnTorch } from '../entities/factories';
import { animateEntities } from '../render/animations';
import { moveEntities } from '../systems/movement';
import { collide, setWorldCollisions } from '../systems/collision';
import { coolDownDamage } from '../systems/damage';
import { fadeMuzzleFlash, flickerLights, gatherLights, refreshLitAreas } from '../systems/lights';
import { steerZombies, thinkInTurn } from '../systems/ai';
import { controlEntity, coolDownGun, holdGun, placePointer, wantsInteraction } from '../systems/control';
import { interact } from '../systems/interaction';
import { camera, focusX, focusY, followTarget, jumpToTarget } from './camera';
import { startWaves } from './waves';
import { LOADS_PER_STEP, loadAllAround, streamWorld } from './world';
import { MODE_BUNNIES, MODE_WAVES, game } from './state';
import { resetEverything } from './reset';

export function spawnPlayerRig(x: f64, y: f64): void {
    const player = spawnPlayer(x, y);
    game.player = player;
    game.controlled = player;
    game.torch = spawnTorch(player);
    game.gun = spawnGun();
    game.muzzleFlash = spawnMuzzleFlash(player);
    camera.target = player;
    holdGun();
}

export function startSession(seed: i32, mode: i32, screenCentreX: f64, screenCentreY: f64): void {
    resetEverything(mode, seed, screenCentreX, screenCentreY);
    setWorldCollisions(mode !== MODE_BUNNIES);
    if (mode === MODE_BUNNIES) return;

    spawnPlayerRig(0, 0);
    const player = game.player;

    const centre = CHUNK_SIZE / 2;
    loadAllAround(centre, centre, screenCentreX, screenCentreY);
    pickSpawnPoint();
    moveTo(player, pickedX, pickedY);
    clearPath(player);
    jumpToTarget();
    holdGun();
    if (mode === MODE_WAVES) {
        startWaves();
    }
}

export function stepSession(dt: f64): void {
    game.time += dt;
    if (game.mode !== MODE_BUNNIES) {
        streamWorld(focusX(), focusY(), camera.halfViewWidth, camera.halfViewHeight, LOADS_PER_STEP);
    }
    controlEntity();
    coolDownGun(dt);
    steerZombies(game.player, dt);
    moveEntities(dt);
    holdGun();
    coolDownDamage(dt);
    animateEntities(dt);
    flickerLights(dt);
    fadeMuzzleFlash(game.muzzleFlash, game.gun, dt);
    placePointer();
    gatherLights();
    collide();
    game.nearbyDoor = interact(game.player, wantsInteraction());
    thinkInTurn(game.player);
    followTarget();
    flushRemovals();
    refreshLitAreas();
}
