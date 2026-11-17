import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { posX, posY } from '../entities/store';
import { spawnPlayer } from '../entities/factories';
import { MAX_ZOOM, MIN_ZOOM, camera, followTarget, isInCurrentOrUpcomingView, isInCurrentView, jumpToTarget, zoomBy } from './camera';
import { freshLevel, openRoom } from '../testing/level';

function cameraOnPlayerAt(x: f64, y: f64): i32 {
    freshLevel(openRoom(4));
    const player = spawnPlayer(x, y);
    camera.target = player;
    jumpToTarget();
    return player;
}

describe('camera', () => {
    test('jumps to its target and exposes world view bounds', () => {
        cameraOnPlayerAt(1000, 2000);
        expect(camera.left).equal(400);
        expect(camera.top).equal(1700);
        expect(camera.right).equal(1600);
        expect(camera.bottom).equal(2300);
    });

    test('shows more of the world when zoomed out, within its limits', () => {
        cameraOnPlayerAt(1000, 1000);
        zoomBy(-0.5);
        expect(camera.halfViewWidth).equal(1200);
        zoomBy(-10);
        expect(camera.zoom).equal(MIN_ZOOM);
        zoomBy(10);
        expect(camera.zoom).equal(MAX_ZOOM);
    });

    test('treats a margin as extra distance beyond the screen edge', () => {
        cameraOnPlayerAt(0, 0);
        expect(isInCurrentView(650, 0, 0)).equal(false);
        expect(isInCurrentView(650, 0, 60)).equal(true);
    });

    test('also counts the view around the target it is moving towards', () => {
        const player = cameraOnPlayerAt(0, 0);
        posX[player] = 5000;
        expect(isInCurrentView(5000, 0, 0)).equal(false);
        expect(isInCurrentOrUpcomingView(5000, 0, 0)).equal(true);
    });

    test('eases towards its target without ever overshooting', () => {
        const player = cameraOnPlayerAt(0, 0);
        posX[player] = 300;
        posY[player] = -2000;
        followTarget();
        expect(camera.x).greaterThan(0);
        expect(camera.x).lessThan(300);
        expect(camera.y).equal(-2000);
    });
});
