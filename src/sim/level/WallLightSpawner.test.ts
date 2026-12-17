import { describe, expect, it } from 'vitest';
import type { ZsChunkData } from '../../contract/world/ZsChunkData';
import { ZsKind } from '../entities/zsEntity';
import { generatedChunk, levelOn } from '../testing/zsFixtures';
import { slotsOf } from '../ZsSlots';
import { WallLightSpawner } from './WallLightSpawner';

const CLOSE_DIGITS = 2;

function chunkWithWallLights(cx : number, wallLights : number[]) : ZsChunkData {
    const chunk = generatedChunk(3, cx, 0);
    chunk.wallLightSpawns = Float32Array.from(wallLights);
    return chunk;
}

describe('WallLightSpawner', () => {
    it('mounts a wall light at every spawn in loaded chunks, facing the right way, and takes them down on unload', () => {
        const fixture = levelOn();
        new WallLightSpawner(fixture.level);
        fixture.load(chunkWithWallLights(0, [100, 120, Math.PI / 2, 0.1, 300, 320, 0, 0.1]));
        fixture.load(chunkWithWallLights(1, [800, 120, Math.PI, 0.7]));
        const mounted = fixture.activeOf(ZsKind.WALL_LIGHT);
        expect(mounted.length).toBe(3);
        expect(mounted[0].pos.x).toBe(100);
        expect(mounted[0].pos.y).toBe(120);
        expect(mounted[0].pos.direction).toBeCloseTo(Math.PI / 2, CLOSE_DIGITS);
        expect(mounted[1].pos.x).toBe(300);
        expect(mounted[1].pos.y).toBe(320);
        expect(mounted[1].pos.direction).toBe(0);
        expect(mounted[2].pos.x).toBe(800);
        expect(mounted[2].pos.y).toBe(120);
        expect(mounted[2].pos.direction).toBeCloseTo(Math.PI, CLOSE_DIGITS);
        fixture.unload(0, 0);
        expect(fixture.activeOf(ZsKind.WALL_LIGHT).length).toBe(1);
    });

    it('remembers which wall lights were shot out when their chunk streams back', () => {
        const fixture = levelOn();
        new WallLightSpawner(fixture.level);
        const chunk = fixture.load(chunkWithWallLights(0, [100, 120, 0, 0.1, 200, 120, 0, 0.1]));
        slotsOf(fixture.activeOf(ZsKind.WALL_LIGHT)[1]).lamp!.break();

        fixture.unload(0, 0);
        fixture.load(chunk);

        const restored = fixture.activeOf(ZsKind.WALL_LIGHT);
        const brokenAt : number[] = [];
        for (let i = 0; i < restored.length; i++) {
            if (slotsOf(restored[i]).lamp!.isBroken) brokenAt.push(restored[i].pos.x);
        }
        expect(brokenAt).toEqual([200]);
    });

    it('reuses wall lights from chunks that unloaded', () => {
        const fixture = levelOn();
        new WallLightSpawner(fixture.level);
        fixture.load(chunkWithWallLights(0, [100, 120, 0, 0.1, 140, 120, 0, 0.1]));
        fixture.unload(0, 0);
        fixture.load(chunkWithWallLights(5, [3500, 120, 0, 0.9]));
        expect(fixture.countOf(ZsKind.WALL_LIGHT)).toBe(2);
        expect(fixture.activeOf(ZsKind.WALL_LIGHT).length).toBe(1);
    });

    it('lights nothing in a chunk with no wall lights', () => {
        const fixture = levelOn();
        new WallLightSpawner(fixture.level);
        fixture.load(chunkWithWallLights(0, []));
        expect(fixture.activeOf(ZsKind.WALL_LIGHT).length).toBe(0);
    });
});
