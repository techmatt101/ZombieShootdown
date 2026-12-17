export interface Lit {
    isLit : boolean;
}

export interface DebugCommands {
    setNoClip(isOn : boolean) : void;
    entityAt(x : number, y : number) : number;
    takeControl(entity : number) : void;
    movePlayerTo(x : number, y : number) : void;
}

export class DebugTool {
    #commands : DebugCommands;
    #lit : Lit;

    constructor(commands : DebugCommands, lit : Lit) {
        this.#commands = commands;
        this.#lit = lit;
    }

    lighting(isOn = true) {
        this.#lit.isLit = isOn;
    }

    noClip(isOn = true) {
        this.#commands.setNoClip(isOn);
    }

    entityAt(x : number, y : number) {
        return this.#commands.entityAt(x, y);
    }

    takeControl(entity : number) {
        this.#commands.takeControl(entity);
    }

    movePlayerTo(x : number, y : number) {
        this.#commands.movePlayerTo(x, y);
    }
}
