import { Entity, EntityKind } from '../Entity';
import { Pointer } from '../components/Pointer';
import { Box } from '../../lib/geometry/Box';
import { Point } from '../../lib/geometry/Point';
import { Camera } from '../../lib/Camera';
import { InputState } from '../../lib/InputState';

export function spawnPointer(input: InputState, camera: Camera): Entity {
    const pointer = new Entity(EntityKind.POINTER, new Point(), new Box(0, 0));
    pointer.addComponent(new Pointer(pointer.pos, input, camera));
    pointer.build();
    return pointer;
}
