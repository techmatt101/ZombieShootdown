import { Entity } from 'apparatus/sim/core/Entity';
import { Health } from 'apparatus/combat/sim/Health';
import { Listener, Signal } from 'apparatus/sim/util/Signal';

export abstract class GameLogic {
    score : i32 = 0;
    wave : i32 = 0;
    hasWaves : boolean = false;
    readonly gameOver : Signal<GameLogic> = new Signal<GameLogic>();

    abstract start(player : Entity) : void;

    playerDied() : void {
        this.gameOver.emit(this);
    }
}

export class EndGameOnDeath extends Listener<Health> {
    private logic : GameLogic;

    constructor(logic : GameLogic) {
        super();
        this.logic = logic;
    }

    hear(health : Health) : void {
        this.logic.playerDied();
    }
}
