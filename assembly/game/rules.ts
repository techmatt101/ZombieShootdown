import { KIND_LAMP, KIND_PLAYER, KIND_WALL_LIGHT, KIND_ZOMBIE, facing, kind, posX, posY, removeLater } from '../entities/store';
import { breakLamp } from '../systems/lights';
import { setDeathHandler } from '../systems/damage';
import { setDoorToggleHandler } from '../systems/interaction';
import { rememberDoor } from './spawners';
import { placeDeadBody } from './deadBodies';
import { onWaveZombieKilled } from './waves';
import { onAmbientZombieKilled } from './ambient';
import { EVENT_GAME_OVER, pushEvent } from './events';
import { MODE_AMBIENT, game } from './state';

export function installRules(): void {
    setDeathHandler(onDeath);
    setDoorToggleHandler(rememberDoor);
}

function onDeath(id: i32): void {
    const entityKind = unchecked(kind[id]);
    if (entityKind === KIND_ZOMBIE) {
        onZombieKilled(id);
    } else if (entityKind === KIND_PLAYER) {
        if (!game.isOver) {
            game.isOver = true;
            pushEvent(EVENT_GAME_OVER, game.score, game.wave, 0);
        }
    } else if (entityKind === KIND_LAMP || entityKind === KIND_WALL_LIGHT) {
        breakLamp(id);
    }
}

function onZombieKilled(zombie: i32): void {
    removeLater(zombie);
    placeDeadBody(unchecked(posX[zombie]), unchecked(posY[zombie]), unchecked(facing[zombie]));
    if (game.mode === MODE_AMBIENT) {
        onAmbientZombieKilled(zombie);
    } else {
        onWaveZombieKilled();
    }
}
