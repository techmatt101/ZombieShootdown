import { Point } from 'apparatus/sim/geometry/Point';

export function copyPoint(out : Point, from : Point) : void {
    out.x = from.x;
    out.y = from.y;
    out.direction = from.direction;
}
