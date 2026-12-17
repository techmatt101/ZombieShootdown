import type { ChunkEventLog } from 'apparatus/contract/world/chunkEvents';
import type { DebugShapeList } from 'apparatus/contract/frame/DebugShapeList';
import type { ZsInputFrame } from '../../contract/input/ZsInputFrame';
import type { ZsSimFrame } from './ZsSimFrame';

export interface ZsSim {
    step(input : ZsInputFrame, dt : number) : void;
    buildFrame(frame : ZsSimFrame) : void;
    zoomBy(amount : number) : void;
    takeChunkEvents(into : ChunkEventLog) : void;
    eventCount() : number;
    eventNumbers() : Float64Array;
    clearEvents() : void;
    buildDebug(into : DebugShapeList) : void;
    entityAt(x : number, y : number) : number;
    entityKind(id : number) : number;
    setNoClip(isOn : boolean) : void;
    movePlayerTo(x : number, y : number) : void;
    takeControl(id : number) : void;
}
