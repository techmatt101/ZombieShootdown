import { Entity } from 'apparatus/sim/core/Entity';
import { Box } from 'apparatus/sim/geometry/Box';
import { InputState } from 'apparatus/sim/input/InputState';
import { Camera } from 'apparatus/sim/view/Camera';
import { Pointer } from '../components/Pointer';
import { ZsKind, at, zsEntity } from './zsEntity';

export function spawnPointer(input : InputState, camera : Camera) : Entity {
    const pointer = zsEntity(ZsKind.POINTER, at(0, 0), new Box(0, 0));
    pointer.addComponent(new Pointer(pointer.pos, input, camera));
    pointer.build();
    return pointer;
}
