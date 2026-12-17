import { describe, expect, it } from 'vitest';
import { EngineInput, GameMode, loadEngine, type Engine } from '../engine/Engine';
import { FLOATS_PER_SPRITE, INTS_PER_RUN } from '../engine/FrameData';
import { ZsGame } from './ZsGame';
import { ZsMode } from '../contract/game/ZsMode';
import { ZsInputFrame } from '../contract/input/ZsInputFrame';
import { ZsAction } from '../contract/input/ZsAction';
import { ZsSpriteBuilder } from './frame/ZsSpriteBuilder';
import { FLOATS_PER_ZS_SPRITE, ZsSpriteAt } from '../contract/frame/zsFrameLayout';
import { textureOfSprite } from '../contract/sprites/zsSprites';
import { slotsOf } from './ZsSlots';
import { LightFrameBuilder } from 'apparatus/lighting/sim/LightFrameBuilder';
import { ZS_LIGHT_SLOTS } from './ZsSlots';
import type { FrameData } from '../engine/FrameData';
import type { LightFrameRecord } from 'apparatus/lighting/contract/LightFrameRecord';
import { ZsKind } from './entities/zsEntity';
import { restartEntityIds } from 'apparatus/sim/core/Entity';

const SEED = 1234;
const CX = 600, CY = 325;
const DT = 0.166;
const FIRST_CHUNK_TEXTURE = 64;
const STEPS = Number(process.env.PARITY_STEPS ?? 600);

interface Seen { texture : number; x : number; y : number; r : number; left : number; top : number; width : number; height : number; alpha : number }

function oldSprites(engine : Engine) : Seen[] {
    const frame = engine.readFrame();
    const out : Seen[] = [];
    for (let r = 0; r < frame.runCount; r++) {
        const at = frame.runOffset + r * INTS_PER_RUN;
        const texture = frame.i32[at], first = frame.i32[at + 3], count = frame.i32[at + 4];
        if (texture >= FIRST_CHUNK_TEXTURE) continue;
        for (let s = first; s < first + count; s++) {
            const o = frame.spriteOffset + s * FLOATS_PER_SPRITE;
            out.push({ texture, x: frame.f32[o], y: frame.f32[o + 1], r: frame.f32[o + 2], left: frame.f32[o + 4], top: frame.f32[o + 5], width: frame.f32[o + 6], height: frame.f32[o + 7], alpha: frame.f32[o + 15] });
        }
    }
    return out;
}

function lightDifference(old : FrameData, record : LightFrameRecord) : string {
    if (old.lightCount !== record.lightCount) return `lights ${old.lightCount}/${record.lightCount}`;
    let worst = 0;
    for (let i = 0; i < old.lightCount * 20; i++) {
        if (i % 20 >= 17) continue;
        worst = Math.max(worst, Math.abs(old.f32[old.lightOffset + i] - record.f32[record.lightOffset + i]));
    }
    if (worst > 1e-4) return `light values ${worst}`;
    if (old.fanFloats !== record.fanFloats) return `fans ${old.fanFloats}/${record.fanFloats}`;
    for (let i = 0; i < old.fanFloats; i++) worst = Math.max(worst, Math.abs(old.f32[old.fanOffset + i] - record.f32[record.fanOffset + i]));
    if (worst > 1e-3) return `fan points ${worst}`;
    if (old.shadowFloats !== record.shadowFloats) return `shadows ${old.shadowFloats}/${record.shadowFloats}`;
    for (let i = 0; i < old.shadowFloats; i++) worst = Math.max(worst, Math.abs(old.f32[old.shadowOffset + i] - record.f32[record.shadowOffset + i]));
    if (worst > 1e-3) return `shadow points ${worst}`;
    if (old.memoryCount !== record.memoryCount) return `memory ${old.memoryCount}/${record.memoryCount}`;
    for (let i = 0; i < old.memoryCount; i++) {
        if (old.i32[old.memoryVersionOffset + i] !== record.u32[record.memoryVersionOffset + i]) return `memory version ${i}`;
        if (old.f32[old.memoryQuadOffset + i * 2] !== record.f32[record.memoryOriginOffset + i * 2]) return `memory place ${i}`;
    }
    return '';
}

function newSprites(game : ZsGame, builder : ZsSpriteBuilder) : Seen[] {
    const record = builder.build(game.drawOrder.entities, game.camera);
    const out : Seen[] = [];
    for (let i = 0; i < record.count; i++) {
        const o = i * FLOATS_PER_ZS_SPRITE;
        const sprite = record.numbers[o + ZsSpriteAt.SPRITE];
        out.push({ texture: sprite === 0 ? -1 : textureOfSprite(sprite), x: record.numbers[o], y: record.numbers[o + 1], r: record.numbers[o + 2],
            left: record.numbers[o + ZsSpriteAt.LEFT], top: record.numbers[o + ZsSpriteAt.TOP], width: record.numbers[o + ZsSpriteAt.WIDTH], height: record.numbers[o + ZsSpriteAt.HEIGHT], alpha: record.numbers[o + ZsSpriteAt.ALPHA] });
    }
    return out;
}

function nearestZombie(game : ZsGame) : { x : number; y : number } | null {
    const entities = game.entities();
    let best : { x : number; y : number } | null = null, bestDistance = Infinity;
    for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (!e.active || e.kind !== ZsKind.ZOMBIE) continue;
        const d = Math.hypot(e.pos.x - game.player.pos.x, e.pos.y - game.player.pos.y);
        if (d < bestDistance) { bestDistance = d; best = { x: e.pos.x - game.player.pos.x, y: e.pos.y - game.player.pos.y }; }
    }
    return best;
}

function script(step : number, frame : ZsInputFrame, engine : Engine, game : ZsGame) {
    const phase = Math.floor(step / 90) % 6;
    const sx = phase === 0 ? 1 : phase === 2 ? -1 : phase === 4 ? 0.5 : 0, sy = phase === 1 ? 1 : phase === 3 ? -1 : phase === 5 ? -0.5 : 0;
    const target = step % 300 < 200 ? nearestZombie(game) : null;
    const ax = target !== null ? target.x : Math.cos(step / 15) * 200, ay = target !== null ? target.y : Math.sin(step / 15) * 200;
    const fire = step % 7 < 3;
    const interact = step % 50 < 2;
    frame.hold(ZsAction.INTERACT, interact);
    engine.setInput(EngineInput.INTERACT, interact ? 1 : 0);
    frame.stickX = sx; frame.stickY = sy; frame.aimX = ax; frame.aimY = ay;
    frame.hold(ZsAction.FIRE, fire);
    engine.setInput(EngineInput.MOVE_X, sx); engine.setInput(EngineInput.MOVE_Y, sy);
    engine.setInput(EngineInput.AIM_X, ax); engine.setInput(EngineInput.AIM_Y, ay);
    engine.setInput(EngineInput.FIRE, fire ? 1 : 0);
}

describe('the new sim against the old engine', () => {
    it.each([[GameMode.WAVES, ZsMode.WAVES], [GameMode.AMBIENT, ZsMode.AMBIENT]])('plays the same (mode %s)', async (oldMode, newMode) => {
        const engine = await loadEngine();
        engine.start(SEED, oldMode, CX, CY);
        const game = new ZsGame(SEED, newMode, CX, CY);
        const builder = new ZsSpriteBuilder();
        const lights = new LightFrameBuilder(ZS_LIGHT_SLOTS);
        let firstLightDiff = -1;
        const frame = new ZsInputFrame();
        const lines : string[] = [];
        let firstDiff = -1;
        for (let step = 0; step < STEPS; step++) {
            const a = oldSprites(engine), b = newSprites(game, builder);
            const record = lights.build(game.lightField, game.entities(), game.masks, game.camera, game.player.pos);
            const lightDiff = lightDifference(engine.readFrame(), record);
            if (lightDiff !== '' && firstLightDiff < 0) {
                firstLightDiff = step;
                lines.push(`LIGHT ${step} ${lightDiff}`);
            }
            let worst = a.length === b.length ? 0 : Infinity;
            for (let i = 0; i < Math.min(a.length, b.length); i++) {
                if (a[i].texture !== b[i].texture && !(a[i].texture === -1 && b[i].texture === -1)) worst = Math.max(worst, 1e9);
                worst = Math.max(worst, Math.abs(a[i].x - b[i].x), Math.abs(a[i].y - b[i].y), Math.abs(a[i].r - b[i].r), Math.abs(a[i].left - b[i].left),
                    Math.abs(a[i].top - b[i].top), Math.abs(a[i].width - b[i].width), Math.abs(a[i].height - b[i].height), Math.abs(a[i].alpha - b[i].alpha));
            }
            const summary = `${step} sprites ${a.length}/${b.length} worst ${worst.toFixed(4)} score ${engine.score}/${game.logic.score} wave ${engine.wave}/${game.logic.wave} hp ${engine.playerHealth}/${slotsOf(game.player).health!.value} lights ${record.lightCount} fans ${record.fanFloats} shadows ${record.shadowFloats} memory ${record.memoryCount}`;
            lines.push(summary);
            if (worst > 0.01 && firstDiff < 0) {
                firstDiff = step;
                lines.push(JSON.stringify(a.slice(0, 40)));
                lines.push(JSON.stringify(b.slice(0, 40)));
            }
            script(step, frame, engine, game);
            game.takeInput(frame);
            engine.step(DT);
            game.update(DT);
        }
        const logFolder = process.env.PARITY_LOG;
        if (logFolder !== undefined) {
            const { writeFileSync } = await import('node:fs');
            writeFileSync(`${logFolder}/parity-${newMode}.txt`, lines.join('\n'));
        }
        expect(firstDiff).toBe(-1);
        expect(firstLightDiff).toBe(-1);
    }, 1200000);
});

const LONG_STEPS = Number(process.env.PARITY_LONG ?? 0);
const PHASE_STEPS = 400;
const HUNT_PHASES = 2;
const DOOR_PHASE = 2;
const PHASES = 4;
const CLOSE_ENOUGH = 60;
const FIRING_RANGE = 450;
const LOST_AFTER = 150;
const DOOR_PRESS_EVERY = 40;
const DOOR_REACH = 120;
const LAMP_REACH = 250;
const EXPLORE_JUMP = 1344;
const UNSCORED_AFTER = 600;

interface Spot { x : number; y : number; distance : number }

function nearestOf(game : ZsGame, kind : ZsKind) : Spot | null {
    const entities = game.entities();
    const player = game.player.pos;
    let best : Spot | null = null;
    for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (!e.active || e.kind !== kind) continue;
        if (kind === ZsKind.LAMP && slotsOf(e).lamp?.isBroken === true) continue;
        const distance = Math.hypot(e.pos.x - player.x, e.pos.y - player.y);
        if (best === null || distance < best.distance) best = { x: e.pos.x, y: e.pos.y, distance };
    }
    return best;
}

class LongScript {
    lostFor = 0;
    unscoredFor = 0;
    lastScore = 0;
    teleports = 0;
    doorPresses = 0;

    play(step : number, frame : ZsInputFrame, engine : Engine, game : ZsGame) {
        const phase = Math.floor(step / PHASE_STEPS) % PHASES;
        const player = game.player.pos;
        let goal : Spot | null = null, aim : Spot | null = null, fire = false, interact = false;
        const zombie = nearestOf(game, ZsKind.ZOMBIE);
        if (phase < HUNT_PHASES) {
            goal = zombie;
            aim = zombie;
            fire = zombie !== null && zombie.distance < FIRING_RANGE;
            this.lostFor = zombie !== null && zombie.distance < FIRING_RANGE ? 0 : this.lostFor + 1;
            if (game.logic.score !== this.lastScore) {
                this.lastScore = game.logic.score;
                this.unscoredFor = 0;
            } else {
                this.unscoredFor++;
            }
            if (this.lostFor > LOST_AFTER || this.unscoredFor > UNSCORED_AFTER) {
                this.unscoredFor = 0;
                if (zombie !== null) this.teleport(zombie.x, zombie.y, engine, game);
                else this.teleport(player.x + EXPLORE_JUMP, player.y, engine, game);
                this.lostFor = 0;
            }
        } else if (phase === DOOR_PHASE) {
            const door = nearestOf(game, ZsKind.DOOR);
            if (door !== null && door.distance > DOOR_REACH && step % PHASE_STEPS === 0) this.teleport(door.x, door.y, engine, game);
            goal = door;
            aim = zombie;
            fire = zombie !== null && zombie.distance < FIRING_RANGE;
            interact = step % DOOR_PRESS_EVERY < 2;
            if (interact && step % DOOR_PRESS_EVERY === 0) this.doorPresses++;
        } else {
            const lamp = nearestOf(game, ZsKind.LAMP);
            goal = lamp !== null && lamp.distance > LAMP_REACH ? lamp : null;
            aim = lamp ?? zombie;
            fire = aim !== null && aim.distance < FIRING_RANGE;
        }
        let sx = 0, sy = 0;
        if (goal !== null && goal.distance > CLOSE_ENOUGH) {
            sx = (goal.x - player.x) / goal.distance;
            sy = (goal.y - player.y) / goal.distance;
        }
        const ax = aim !== null ? aim.x - player.x : Math.cos(step / 15) * 200;
        const ay = aim !== null ? aim.y - player.y : Math.sin(step / 15) * 200;
        frame.stickX = sx; frame.stickY = sy; frame.aimX = ax; frame.aimY = ay;
        frame.hold(ZsAction.FIRE, fire);
        frame.hold(ZsAction.INTERACT, interact);
        engine.setInput(EngineInput.MOVE_X, sx); engine.setInput(EngineInput.MOVE_Y, sy);
        engine.setInput(EngineInput.AIM_X, ax); engine.setInput(EngineInput.AIM_Y, ay);
        engine.setInput(EngineInput.FIRE, fire ? 1 : 0);
        engine.setInput(EngineInput.INTERACT, interact ? 1 : 0);
    }

    teleport(x : number, y : number, engine : Engine, game : ZsGame) {
        engine.exports.movePlayerTo(x, y);
        game.movePlayerTo(x, y);
        this.teleports++;
    }
}

function brokenLamps(game : ZsGame) : number {
    const entities = game.entities();
    let count = 0;
    for (let i = 0; i < entities.length; i++) {
        if (entities[i].active && entities[i].kind === ZsKind.LAMP && slotsOf(entities[i]).lamp?.isBroken === true) count++;
    }
    return count;
}

function spriteDifference(a : Seen[], b : Seen[]) : number {
    let worst = a.length === b.length ? 0 : Infinity;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
        if (a[i].texture !== b[i].texture) worst = Math.max(worst, 1e9);
        worst = Math.max(worst, Math.abs(a[i].x - b[i].x), Math.abs(a[i].y - b[i].y), Math.abs(a[i].r - b[i].r), Math.abs(a[i].left - b[i].left),
            Math.abs(a[i].top - b[i].top), Math.abs(a[i].width - b[i].width), Math.abs(a[i].height - b[i].height), Math.abs(a[i].alpha - b[i].alpha));
    }
    return worst;
}

describe.skipIf(LONG_STEPS === 0)('a long game in both sims', () => {
    it.each([[GameMode.WAVES, ZsMode.WAVES], [GameMode.AMBIENT, ZsMode.AMBIENT]])('hunts, opens and shuts doors, shoots lamps, dies and starts again alike (mode %s)', async (oldMode, newMode) => {
        let lives = 0, seed = SEED;
        let engine = await loadEngine();
        restartEntityIds();
        engine.start(seed, oldMode, CX, CY);
        let game = new ZsGame(seed, newMode, CX, CY);
        const builder = new ZsSpriteBuilder();
        const lights = new LightFrameBuilder(ZS_LIGHT_SLOTS);
        const frame = new ZsInputFrame();
        const script = new LongScript();
        const lines : string[] = [];
        let parted = -1, bestWave = 0, totalScore = 0, lowestHealth = Infinity;
        for (let step = 0; step < LONG_STEPS; step++) {
            const a = oldSprites(engine), b = newSprites(game, builder);
            const record = lights.build(game.lightField, game.entities(), game.masks, game.camera, game.player.pos);
            const lightDiff = lightDifference(engine.readFrame(), record);
            const worst = spriteDifference(a, b);
            const hp = slotsOf(game.player).health!.value;
            const rules = `score ${engine.score}/${game.logic.score} wave ${engine.wave}/${game.logic.wave} hp ${engine.playerHealth}/${hp} over ${engine.isGameOver}/${game.isOver}`;
            if (step % 1000 === 0) lines.push(`${step} life ${lives} ${rules} teleports ${script.teleports} doors ${script.doorPresses} broken lamps ${brokenLamps(game)}`);
            const rulesDiffer = engine.score !== game.logic.score || engine.wave !== game.logic.wave || engine.playerHealth !== hp || engine.isGameOver !== game.isOver;
            if (worst > 0.01 || lightDiff !== '' || rulesDiffer) {
                parted = step;
                lines.push(`PARTED at ${step} (life ${lives}): sprites ${a.length}/${b.length} worst ${worst} light '${lightDiff}' ${rules}`);
                lines.push(JSON.stringify(a.slice(0, 30)));
                lines.push(JSON.stringify(b.slice(0, 30)));
                break;
            }
            bestWave = Math.max(bestWave, game.logic.wave);
            lowestHealth = Math.min(lowestHealth, hp);
            if (game.isOver) {
                totalScore += game.logic.score;
                lines.push(`${step} died: life ${lives} score ${game.logic.score} wave ${game.logic.wave}`);
                lives++;
                seed++;
                engine = await loadEngine();
                restartEntityIds();
                engine.start(seed, oldMode, CX, CY);
                game = new ZsGame(seed, newMode, CX, CY);
                continue;
            }
            script.play(step, frame, engine, game);
            game.takeInput(frame);
            engine.step(DT);
            game.update(DT);
        }
        totalScore += game.isOver ? 0 : game.logic.score;
        lines.push(`end: parted ${parted} lives ${lives} best wave ${bestWave} total score ${totalScore} lowest hp ${lowestHealth} teleports ${script.teleports} door presses ${script.doorPresses}`);
        const logFolder = process.env.PARITY_LOG;
        if (logFolder !== undefined) {
            const { writeFileSync } = await import('node:fs');
            writeFileSync(`${logFolder}/long-${newMode}.txt`, lines.join('\n'));
        }
        expect(parted).toBe(-1);
    }, 3600000);
});
