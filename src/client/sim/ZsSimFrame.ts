import { CameraPose } from 'apparatus/contract/frame/CameraPose';
import { FrameCore } from 'apparatus/contract/frame/FrameCore';
import { LightFrameRecord } from 'apparatus/lighting/contract/LightFrameRecord';
import { ZsHudAt } from '../../contract/frame/ZsHud';

export class ZsSimFrame extends FrameCore {
    spriteNumbers : Float32Array<ArrayBufferLike> = new Float32Array(0);
    spriteCount = 0;
    floorCells : Int32Array<ArrayBufferLike> = new Int32Array(0);
    floorCount = 0;
    hud : Float64Array<ArrayBufferLike> = new Float64Array(ZsHudAt.COUNT);
    light = new LightFrameRecord();
    readonly inputPose = new CameraPose();

    show(dt : number) {
        this.dt = dt;
        const hud = this.hud, camera = this.camera;
        const halfWidth = hud[ZsHudAt.HALF_VIEW_WIDTH], halfHeight = hud[ZsHudAt.HALF_VIEW_HEIGHT];
        camera.x = hud[ZsHudAt.CAMERA_X];
        camera.y = hud[ZsHudAt.CAMERA_Y];
        camera.zoom = hud[ZsHudAt.ZOOM];
        camera.left = Math.trunc(hud[ZsHudAt.VIEW_LEFT]);
        camera.top = Math.trunc(hud[ZsHudAt.VIEW_TOP]);
        camera.right = hud[ZsHudAt.VIEW_LEFT] + halfWidth * 2;
        camera.bottom = hud[ZsHudAt.VIEW_TOP] + halfHeight * 2;
        camera.screenCentreX = hud[ZsHudAt.SCREEN_CENTRE_X];
        camera.screenCentreY = hud[ZsHudAt.SCREEN_CENTRE_Y];
        camera.hasTarget = hud[ZsHudAt.HAS_TARGET] !== 0;
        camera.targetX = hud[ZsHudAt.TARGET_X];
        camera.targetY = hud[ZsHudAt.TARGET_Y];
        const pose = this.inputPose;
        pose.x = camera.x;
        pose.y = camera.y;
        pose.zoom = camera.zoom;
        pose.left = hud[ZsHudAt.VIEW_LEFT];
        pose.top = hud[ZsHudAt.VIEW_TOP];
        pose.right = camera.right;
        pose.bottom = camera.bottom;
        pose.screenCentreX = camera.screenCentreX;
        pose.screenCentreY = camera.screenCentreY;
        pose.hasTarget = camera.hasTarget;
        pose.targetX = camera.targetX;
        pose.targetY = camera.targetY;
    }
}
