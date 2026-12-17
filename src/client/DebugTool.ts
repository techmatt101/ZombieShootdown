import type { Engine } from '../engine/Engine';

export interface Lit {
    isLit : boolean;
}

export class DebugTool {
    #engine : Engine;
    #lit : Lit;

    constructor(engine : Engine, lit : Lit) {
        this.#engine = engine;
        this.#lit = lit;
    }

    lighting(isOn = true) {
        this.#lit.isLit = isOn;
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

    movePlayerTo(x : number, y : number) {
        this.#engine.exports.movePlayerTo(x, y);
    }
}
