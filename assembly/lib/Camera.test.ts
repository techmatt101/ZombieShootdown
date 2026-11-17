import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Camera, MAX_ZOOM, MIN_ZOOM } from './Camera';
import { Vector } from './geometry/Vector';

const SCREEN_CENTRE_X: f64 = 600;
const SCREEN_CENTRE_Y: f64 = 300;
const WHOLE_PIXEL_CLOSENESS: f64 = 0.5;

function cameraAt(x: f64, y: f64, zoom: f64 = 1): Camera {
    const camera = new Camera(SCREEN_CENTRE_X, SCREEN_CENTRE_Y);
    camera.zoom = zoom;
    camera.setTarget(new Vector(x, y));
    camera.jumpToTarget();
    return camera;
}

describe('Camera', () => {
    test('jumps to its target and exposes world view bounds', () => {
        const camera = cameraAt(1000, 500);
        const view = camera.view;
        expect([view.left, view.top, view.right, view.bottom]).equal([400, 200, 1600, 800]);
    });

    test('shows more of the world when zoomed out', () => {
        const camera = cameraAt(0, 0, 0.5);
        expect([camera.halfView.x, camera.halfView.y]).equal([1200, 600]);
        expect(camera.isInCurrentView(new Vector(1100, 0))).equal(true);
        expect(camera.isInCurrentView(new Vector(1300, 0))).equal(false);
    });

    test('treats a margin as extra distance beyond the screen edge', () => {
        const camera = cameraAt(0, 0);
        expect(camera.isInCurrentView(new Vector(650, 0))).equal(false);
        expect(camera.isInCurrentView(new Vector(650, 0), 64)).equal(true);
    });

    test('also counts the view around the target it is moving towards', () => {
        const camera = cameraAt(0, 0);
        camera.setTarget(new Vector(5000, 0));
        expect(camera.isInCurrentView(new Vector(5000, 0))).equal(false);
        expect(camera.isInCurrentOrUpcomingView(new Vector(5000, 0))).equal(true);
    });

    test('eases towards its target without ever overshooting', () => {
        const camera = cameraAt(0, 0);
        camera.setTarget(new Vector(500, -2000));
        for (let frame = 0; frame < 50; frame++) {
            camera.update(1);
            expect(camera.pos.x).lessThanOrEqual(500);
            expect(camera.pos.y).greaterThanOrEqual(-2000);
        }
        expect(camera.pos.x).closeTo(500, WHOLE_PIXEL_CLOSENESS);
        expect(camera.pos.y).closeTo(-2000, WHOLE_PIXEL_CLOSENESS);
    });

    test('keeps zoom within its limits', () => {
        const camera = cameraAt(0, 0);
        camera.zoomBy(-10);
        expect(camera.zoom).equal(MIN_ZOOM);
        camera.zoomBy(10);
        expect(camera.zoom).equal(MAX_ZOOM);
        expect(camera.halfView.x).equal(SCREEN_CENTRE_X / MAX_ZOOM);
    });
});
