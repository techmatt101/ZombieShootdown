import { describe, expect, test } from 'assemblyscript-unittest-framework/assembly';
import { Pool, PoolFactory, Poolable } from './Pool';

class Pooled extends Poolable {
    resets: i32 = 0;

    reset(): void {
        this.resets++;
    }
}

class CountingFactory extends PoolFactory<Pooled> {
    built: i32 = 0;

    create(): Pooled {
        this.built++;
        return new Pooled();
    }
}

describe('Pool', () => {
    test('builds new objects while none are available', () => {
        const factory = new CountingFactory();
        const pool = new Pool<Pooled>(factory);
        const first = pool.acquire();
        const second = pool.acquire();
        expect(first !== second).equal(true);
        expect(factory.built).equal(2);
        expect(pool.size).equal(2);
    });

    test('reuses released objects and resets them', () => {
        const pool = new Pool<Pooled>(new CountingFactory());
        const first = pool.acquire();
        pool.acquire();
        first.available = true;
        const reused = pool.acquire();
        expect(reused === first).equal(true);
        expect(reused.available).equal(false);
        expect(reused.resets).equal(2);
        expect(pool.size).equal(2);
    });

    test('hands out released objects before building more', () => {
        const factory = new CountingFactory();
        const pool = new Pool<Pooled>(factory);
        const first = pool.acquire();
        const second = pool.acquire();
        const third = pool.acquire();
        first.available = true;
        second.available = true;
        third.available = true;
        pool.acquire();
        pool.acquire();
        pool.acquire();
        expect(factory.built).equal(3);
        expect(pool.size).equal(3);
    });
});
