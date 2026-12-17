import { Vector } from 'apparatus/sim/geometry/Vector';
import { TileMap } from 'apparatus/sim/world/TileMap';
import { CHUNK_SIZE } from 'apparatus/contract/world/constants';
import { ZsChunkData } from '../../contract/world/ZsChunkData';

export function spawnPoint(tileMap : TileMap<ZsChunkData>, out : Vector) : Vector {
    const centre = new Vector(f64(CHUNK_SIZE) / 2, f64(CHUNK_SIZE) / 2);
    const candidates : Vector[] = [];
    const count = tileMap.openFloorNearInto(centre, CHUNK_SIZE, candidates);
    out.copy(centre);
    let nearest = Infinity;
    for (let i = 0; i < count; i++) {
        const distance = candidates[i].distanceTo(centre);
        if (distance < nearest) {
            nearest = distance;
            out.copy(candidates[i]);
        }
    }
    return out;
}
