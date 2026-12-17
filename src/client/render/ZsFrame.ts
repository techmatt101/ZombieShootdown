import { FrameCore } from 'apparatus/contract/frame/FrameCore';
import { emptyFrame, type FrameData } from '../../engine/FrameData';

export class ZsFrame extends FrameCore {
    data : FrameData = emptyFrame();

    show(data : FrameData, dt : number) {
        this.data = data;
        this.dt = dt;
        const camera = this.camera;
        camera.left = Math.trunc(data.viewLeft);
        camera.top = Math.trunc(data.viewTop);
        camera.zoom = data.zoom;
    }
}
