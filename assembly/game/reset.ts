import { clearChunks } from '../world/chunks';
import { clearEntities } from '../entities/store';
import { clearLightField } from '../lighting/lightField';
import { clearMapMemory } from '../lighting/mapMemory';
import { resetThinking } from '../systems/ai';
import { resetControl } from '../systems/control';
import { resetCamera } from './camera';
import { clearEvents } from './events';
import { clearSpawners } from './spawners';
import { clearAmbient } from './ambient';
import { clearDeadBodies } from './deadBodies';
import { clearInput } from './input';
import { installRules } from './rules';
import { resetGame } from './state';
import { clearFrame } from '../render/frame';

export function resetEverything(mode: i32, seed: i32, screenCentreX: f64, screenCentreY: f64): void {
    installRules();
    clearChunks();
    clearEntities();
    clearLightField();
    clearMapMemory();
    clearSpawners();
    clearAmbient();
    clearDeadBodies();
    clearEvents();
    clearInput();
    resetControl();
    resetThinking();
    resetGame(mode, seed);
    resetCamera(screenCentreX, screenCentreY);
    clearFrame();
}
