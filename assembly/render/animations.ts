import { ANIMATION, entityBound, isOn } from '../entities/store';
import { animation, animationStep, animationTime, setCrop } from '../entities/components';

export const ANIMATION_PLAYER_FIRING: i32 = 0;
export const ANIMATION_ZOMBIE_SHAMBLE: i32 = 1;
export const ANIMATION_ZOMBIE_DYING: i32 = 2;

const NOT_SHOWN: i32 = -1;
const MAX_FRAMES: i32 = 16;
const ANIMATION_COUNT: i32 = 3;

const PLAYER_FRAME_WIDTH: f64 = 30;
const PLAYER_FRAME_HEIGHT: f64 = 18;
export const PLAYER_IDLE_FRAME: i32 = 4;
const ZOMBIE_FRAME_WIDTH: f64 = 28;
const ZOMBIE_FRAME_HEIGHT: f64 = 20;
const DEATH_CELL: f64 = 33;
const FALLING_BODY_X: f64 = 1;
const BLOOD_BURST_X: f64 = 32;
const BLOOD_POOL_X: f64 = 64;
const SPREAD_POOL_X: f64 = 111;

const frameX = new StaticArray<f64>(MAX_FRAMES);
const frameY = new StaticArray<f64>(MAX_FRAMES);
const frameWidth = new StaticArray<f64>(MAX_FRAMES);
const frameHeight = new StaticArray<f64>(MAX_FRAMES);
const frameUntil = new StaticArray<f64>(MAX_FRAMES);
const firstFrame = new StaticArray<i32>(ANIMATION_COUNT);
const frameCount = new StaticArray<i32>(ANIMATION_COUNT);
const animationLength = new StaticArray<f64>(ANIMATION_COUNT);
const playsOnce = new StaticArray<bool>(ANIMATION_COUNT);
let framesDefined: i32 = 0;
let defining: i32 = 0;

defineAnimation(ANIMATION_PLAYER_FIRING, 1.5, true);
for (let i = 0; i < 4; i++) {
    addFrame(0, <f64>i * PLAYER_FRAME_HEIGHT, PLAYER_FRAME_WIDTH, PLAYER_FRAME_HEIGHT, 0.4 + 0.35 * <f64>i);
}
addFrame(0, <f64>PLAYER_IDLE_FRAME * PLAYER_FRAME_HEIGHT, PLAYER_FRAME_WIDTH, PLAYER_FRAME_HEIGHT, 1.5);

defineAnimation(ANIMATION_ZOMBIE_SHAMBLE, 4, false);
addFrame(0, 0, ZOMBIE_FRAME_WIDTH, ZOMBIE_FRAME_HEIGHT, 2);
addFrame(0, ZOMBIE_FRAME_HEIGHT, ZOMBIE_FRAME_WIDTH, ZOMBIE_FRAME_HEIGHT, 4);

defineAnimation(ANIMATION_ZOMBIE_DYING, 7, true);
addFrame(FALLING_BODY_X, 0, DEATH_CELL, DEATH_CELL, 1.5);
addFrame(BLOOD_BURST_X, 0, DEATH_CELL, DEATH_CELL, 3);
addFrame(BLOOD_POOL_X, 0, DEATH_CELL, DEATH_CELL, 6);
addFrame(SPREAD_POOL_X, 0, DEATH_CELL, DEATH_CELL, 7);

function defineAnimation(id: i32, length: f64, once: bool): void {
    defining = id;
    unchecked(firstFrame[id] = framesDefined);
    unchecked(frameCount[id] = 0);
    unchecked(animationLength[id] = length);
    unchecked(playsOnce[id] = once);
}

function addFrame(x: f64, y: f64, w: f64, h: f64, shownUntil: f64): void {
    unchecked(frameX[framesDefined] = x);
    unchecked(frameY[framesDefined] = y);
    unchecked(frameWidth[framesDefined] = w);
    unchecked(frameHeight[framesDefined] = h);
    unchecked(frameUntil[framesDefined] = shownUntil);
    framesDefined++;
    unchecked(frameCount[defining]++);
}

function showFrame(entity: i32, animationId: i32, step: i32): void {
    const frame = unchecked(firstFrame[animationId]) + step;
    setCrop(entity, unchecked(frameX[frame]), unchecked(frameY[frame]), unchecked(frameWidth[frame]), unchecked(frameHeight[frame]));
}

export function startAnimation(entity: i32, animationId: i32): void {
    unchecked(animation[entity] = animationId);
    if (unchecked(playsOnce[animationId])) {
        unchecked(animationTime[entity] = animationLength[animationId]);
        unchecked(animationStep[entity] = frameCount[animationId] - 1);
    } else {
        unchecked(animationTime[entity] = 0);
        unchecked(animationStep[entity] = 0);
    }
    showFrame(entity, animationId, unchecked(animationStep[entity]));
}

export function playAnimation(entity: i32): void {
    unchecked(animationTime[entity] = 0);
    unchecked(animationStep[entity] = NOT_SHOWN);
    showFrame(entity, unchecked(animation[entity]), 0);
}

export function updateAnimation(entity: i32, dt: f64): void {
    const animationId = unchecked(animation[entity]);
    const length = unchecked(animationLength[animationId]);
    let time = unchecked(animationTime[entity]) + dt;
    let step = max(unchecked(animationStep[entity]), 0);
    if (time > length) {
        if (unchecked(playsOnce[animationId])) {
            time = length;
        } else {
            time %= length;
            step = 0;
        }
    }
    const first = unchecked(firstFrame[animationId]);
    const lastStep = unchecked(frameCount[animationId]) - 1;
    while (step < lastStep && time > unchecked(frameUntil[first + step])) {
        step++;
    }
    unchecked(animationTime[entity] = time);
    if (step !== unchecked(animationStep[entity])) {
        unchecked(animationStep[entity] = step);
        showFrame(entity, animationId, step);
    }
}

export function frameCountOf(animationId: i32): i32 {
    return unchecked(frameCount[animationId]);
}

export function animateEntities(dt: f64): void {
    const bound = entityBound();
    for (let id = 0; id < bound; id++) {
        if (isOn(id, ANIMATION)) updateAnimation(id, dt);
    }
}
