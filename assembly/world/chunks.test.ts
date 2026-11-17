import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { MAX_CHUNKS, NO_CHUNK, chunksVersion, claimSlot, clearChunks, loadedChunkCount, releaseSlot, slotAt, slotCx, slotCy } from './chunks';

function claimGrid(size: i32): void {
    for (let cy = -size; cy <= size; cy++) {
        for (let cx = -size; cx <= size; cx++) {
            claimSlot(cx, cy);
        }
    }
}

describe('chunk table', () => {
    test('finds a claimed chunk by its coordinates and nothing else', () => {
        clearChunks();
        const slot = claimSlot(3, -4);
        expect(slot).notEqual(NO_CHUNK);
        expect(slotAt(3, -4)).equal(slot);
        expect(slotCx[slot]).equal(3);
        expect(slotCy[slot]).equal(-4);
        expect(slotAt(-4, 3)).equal(NO_CHUNK);
    });

    test('refuses to claim the same chunk twice', () => {
        clearChunks();
        claimSlot(1, 1);
        expect(claimSlot(1, 1)).equal(NO_CHUNK);
        expect(loadedChunkCount()).equal(1);
    });

    test('keeps every other chunk findable after releasing ones in the middle of a probe run', () => {
        clearChunks();
        claimGrid(5);
        for (let cx = -5; cx <= 5; cx += 2) {
            releaseSlot(slotAt(cx, 0));
        }
        for (let cy = -5; cy <= 5; cy++) {
            for (let cx = -5; cx <= 5; cx++) {
                const isReleased = cy === 0 && (cx + 5) % 2 === 0;
                expect(slotAt(cx, cy) === NO_CHUNK).equal(isReleased);
            }
        }
        expect(loadedChunkCount()).equal(11 * 11 - 6);
    });

    test('reuses released slots and bumps its version on every change', () => {
        clearChunks();
        const before = chunksVersion();
        const slot = claimSlot(0, 0);
        releaseSlot(slot);
        expect(claimSlot(9, 9)).equal(slot);
        expect(chunksVersion()).equal(before + 3);
    });

    test('stops claiming once every slot is taken', () => {
        clearChunks();
        for (let i = 0; i < MAX_CHUNKS; i++) {
            claimSlot(i, 0);
        }
        expect(claimSlot(-1, -1)).equal(NO_CHUNK);
    });
});
