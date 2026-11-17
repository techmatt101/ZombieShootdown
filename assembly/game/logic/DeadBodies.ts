import { Entity } from '../../core/Entity';
import { spawnDeadZombie } from '../../core/factories/EnemyFactory';
import { Level } from '../../core/level/Level';
import { Point } from '../../lib/geometry/Point';

const MAX_DEAD_BODIES: i32 = 64;

export class DeadBodies {
    private level: Level;
    private bodies: Entity[] = [];
    private oldestIndex: i32 = 0;

    constructor(level: Level) {
        this.level = level;
    }

    get count(): i32 {
        return this.bodies.length;
    }

    place(fallenAt: Point): void {
        const body = this.bodies.length < MAX_DEAD_BODIES ? this.spawnNewBody() : this.reuseOldestBody();
        body.pos.copyPoint(fallenAt);
        body.components.spriteAnimator!.play();
    }

    private spawnNewBody(): Entity {
        const body = spawnDeadZombie();
        this.level.addEntity(body);
        this.bodies.push(body);
        return body;
    }

    private reuseOldestBody(): Entity {
        const body = unchecked(this.bodies[this.oldestIndex]);
        this.oldestIndex = (this.oldestIndex + 1) % MAX_DEAD_BODIES;
        return body;
    }
}
