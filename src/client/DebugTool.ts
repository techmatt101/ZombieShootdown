import type { Engine } from '../engine/Engine';

export class DebugTool {
    #engine : Engine;

    constructor(engine : Engine) {
        this.#engine = engine;
    }

    noClip(isOn = true) {
        this.#engine.exports.setNoClip(isOn ? 1 : 0);
    }

    entityAt(x : number, y : number) {
        return this.#engine.exports.entityAt(x, y);
    }

    takeControl(entity : number) {
        this.#engine.exports.takeControl(entity);
    }
}
