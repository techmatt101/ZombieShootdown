import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { AnimationFrame, SpriteAnimation, SpriteAnimationData } from './SpriteAnimation';
import { Vector } from '../../lib/geometry/Vector';
import { Texture } from '../../lib/Texture';

const SHEET_TEXTURE_ID: i32 = 1;

function frame(y: f64, time: f64): AnimationFrame {
    return new AnimationFrame(0, y, 28, 20, time);
}

function texture(): Texture {
    return new Texture(SHEET_TEXTURE_ID, new Vector(0, 0), 28, 20);
}

describe('SpriteAnimation', () => {
    test('advances to the frame whose time has been reached, then loops', () => {
        const animation = new SpriteAnimation(new SpriteAnimationData(4, [frame(0, 2), frame(20, 4)]));
        const target = texture();
        animation.update(2.5, target);
        expect(target.sourcePos.y).equal(20);
        animation.update(2, target);
        expect(target.sourcePos.y).equal(0);
    });

    test('stays on the last frame when the loop runs longer than its keyframes', () => {
        const animation = new SpriteAnimation(new SpriteAnimationData(2, [frame(0, 0), frame(20, 1)]));
        const target = texture();
        animation.update(1.5, target);
        expect(target.sourcePos.y).equal(20);
    });

    test('rests on its last frame when it only plays once, until it is played', () => {
        const animation = new SpriteAnimation(new SpriteAnimationData(2, [frame(0, 1), frame(20, 2)], true));
        const target = texture();
        target.sourcePos.y = 20;
        animation.update(10, target);
        expect(target.sourcePos.y).equal(20);
    });

    test('runs through once when played, then holds the last frame instead of looping', () => {
        const animation = new SpriteAnimation(new SpriteAnimationData(2, [frame(0, 1), frame(20, 2)], true));
        const target = texture();
        animation.play();
        animation.update(0.5, target);
        expect(target.sourcePos.y).equal(0);
        animation.update(1, target);
        expect(target.sourcePos.y).equal(20);
        animation.update(10, target);
        expect(target.sourcePos.y).equal(20);
    });

    test('starts again from the first frame when played mid-way', () => {
        const animation = new SpriteAnimation(new SpriteAnimationData(2, [frame(0, 1), frame(20, 2)], true));
        const target = texture();
        animation.play();
        animation.update(1.5, target);
        expect(target.sourcePos.y).equal(20);
        animation.play();
        animation.update(0.1, target);
        expect(target.sourcePos.y).equal(0);
    });
});
