import { describe, expect, it } from 'vitest';
import { ZsGame } from './ZsGame';
import { ZsMode } from '../contract/game/ZsMode';
import { ZsInputFrame } from '../contract/input/ZsInputFrame';
import { ZsAction } from '../contract/input/ZsAction';
import { slotsOf } from './ZsSlots';
import { ZsKind } from './entities/zsEntity';

const SEED = 1234;
const DT = 1 / 6;

function countOf(game : ZsGame, kind : ZsKind) : number {
    let count = 0;
    const entities = game.entities();
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].kind === kind && entities[i].active) count++;
    }
    return count;
}

describe('ZsGame', () => {
    it('starts a wave of zombies around a player standing on open floor', () => {
        const game = new ZsGame(SEED, ZsMode.WAVES, 600, 325);
        expect(game.logic.wave).toBe(1);
        expect(countOf(game, ZsKind.ZOMBIE)).toBe(4);
        expect(game.tileMap.isSolidAt(game.player.pos.x, game.player.pos.y)).toBe(false);
        expect(game.chunks.chunks().length).toBeGreaterThan(0);
    });

    it('walks and fires as told', () => {
        const game = new ZsGame(SEED, ZsMode.WAVES, 600, 325);
        const input = new ZsInputFrame();
        input.stickX = 1;
        input.aimX = 100;
        input.hold(ZsAction.FIRE, true);
        const startX = game.player.pos.x;
        for (let i = 0; i < 30; i++) {
            game.takeInput(input);
            game.update(DT);
        }
        expect(game.player.pos.x).not.toBe(startX);
        expect(countOf(game, ZsKind.BULLET)).toBeGreaterThan(0);
        expect(slotsOf(game.player).health!.value).toBeGreaterThan(0);
    });

    it('sets out spawns of each chunk in ambient mode', () => {
        const game = new ZsGame(SEED, ZsMode.AMBIENT, 600, 325);
        expect(countOf(game, ZsKind.ZOMBIE)).toBeGreaterThan(0);
        expect(countOf(game, ZsKind.LAMP) + countOf(game, ZsKind.WALL_LIGHT)).toBeGreaterThan(0);
    });
});
