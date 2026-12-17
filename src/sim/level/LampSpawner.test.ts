import { describe, expect, it } from 'vitest';
import type { ZsChunkData } from '../../contract/world/ZsChunkData';
import { ZsKind } from '../entities/zsEntity';
import { generatedChunk, levelOn } from '../testing/zsFixtures';
import { slotsOf } from '../ZsSlots';
import { LampSpawner } from './LampSpawner';

function chunkWithLamps(cx : number, lamps : number[]) : ZsChunkData {
    const chunk = generatedChunk(3, cx, 0);
    chunk.lampSpawns = Float32Array.from(lamps);
    return chunk;
}

describe('LampSpawner', () => {
    it('lights a lamp at every lamp spawn in loaded chunks and puts them away on unload', () => {
        const fixture = levelOn();
        new LampSpawner(fixture.level);
        fixture.load(chunkWithLamps(0, [100, 120, 0.1, 300, 320, 0.9]));
        fixture.load(chunkWithLamps(1, [800, 120, 0.5]));
        const lit = fixture.activeOf(ZsKind.LAMP);
        expect(lit.length).toBe(3);
        expect(lit[0].pos.x).toBe(100);
        expect(lit[0].pos.y).toBe(120);
        expect(lit[1].pos.x).toBe(300);
        expect(lit[1].pos.y).toBe(320);
        expect(lit[2].pos.x).toBe(800);
        expect(lit[2].pos.y).toBe(120);
        fixture.unload(0, 0);
        expect(fixture.activeOf(ZsKind.LAMP).length).toBe(1);
    });

    it('remembers where a lamp was pushed and whether it was broken when its chunk streams back', () => {
        const fixture = levelOn();
        new LampSpawner(fixture.level);
        const chunk = fixture.load(chunkWithLamps(0, [100, 120, 0.1]));
        const lamp = fixture.activeOf(ZsKind.LAMP)[0];
        lamp.pos.set(150, 160);
        slotsOf(lamp).lamp!.break();

        fixture.unload(0, 0);
        fixture.load(chunk);

        const restored = fixture.activeOf(ZsKind.LAMP)[0];
        expect(restored.pos.x).toBe(150);
        expect(restored.pos.y).toBe(160);
        expect(slotsOf(restored).lamp!.isBroken).toBe(true);
    });

    it('reuses lamps from chunks that unloaded', () => {
        const fixture = levelOn();
        new LampSpawner(fixture.level);
        fixture.load(chunkWithLamps(0, [100, 120, 0.1]));
        fixture.unload(0, 0);
        fixture.load(chunkWithLamps(1, [800, 120, 0.5]));
        expect(fixture.countOf(ZsKind.LAMP)).toBe(1);
    });
});
