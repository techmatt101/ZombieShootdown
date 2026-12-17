import { Entity } from 'apparatus/sim/core/Entity';
import { Level } from 'apparatus/sim/core/level/Level';
import { Point } from 'apparatus/sim/geometry/Point';
import { spawnDeadZombie } from '../entities/zombies';
import { slotsOf } from '../ZsSlots';
import { copyPoint } from '../components/copyPoint';

export const MAX_DEAD_BODIES : i32 = 64;

export class DeadBodies {
    private level : Level;
    private bodies : Entity[] = [];
    private oldestIndex : i32 = 0;

    constructor(level : Level) {
        this.level = level;
    }

    get count() : i32 {
        return this.bodies.length;
    }

    place(fallenAt : Point) : void {
        const body = this.bodies.length < MAX_DEAD_BODIES ? this.spawnNewBody() : this.reuseOldestBody();
        copyPoint(body.pos, fallenAt);
        slotsOf(body).spriteAnimator!.play();
    }

    private spawnNewBody() : Entity {
        const body = spawnDeadZombie();
        this.level.addEntity(body);
        this.bodies.push(body);
        return body;
    }

    private reuseOldestBody() : Entity {
        const body = this.bodies[this.oldestIndex];
        this.oldestIndex = (this.oldestIndex + 1) % MAX_DEAD_BODIES;
        return body;
    }
}
