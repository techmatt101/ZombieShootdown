import { Entity } from '../../core/Entity';
import { Health, HealthListener } from '../../core/components/Health';
import { ChunkListener } from '../../world/ChunkStreamer';

export abstract class GameOverListener {
    abstract onGameOver(logic: GameLogic): void;
}

export abstract class GameLogic extends ChunkListener {
    score: i32 = 0;
    wave: i32 = 0;
    hasWaves: bool = false;
    private gameOverListeners: GameOverListener[] = [];

    abstract start(player: Entity): void;

    onGameOver(listener: GameOverListener): void {
        this.gameOverListeners.push(listener);
    }

    offGameOver(listener: GameOverListener): void {
        const index = this.gameOverListeners.indexOf(listener);
        if (index >= 0) this.gameOverListeners.splice(index, 1);
    }

    playerDied(): void {
        this.endGame();
    }

    protected endGame(): void {
        const listeners = this.gameOverListeners;
        for (let i = 0; i < listeners.length; i++) {
            unchecked(listeners[i]).onGameOver(this);
        }
    }
}

export class EndGameOnDeath extends HealthListener {
    constructor(private logic: GameLogic) {
        super();
    }

    onDeath(health: Health): void {
        this.logic.playerDied();
    }
}
