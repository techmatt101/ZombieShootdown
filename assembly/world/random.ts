const TWO_TO_THE_32: f64 = 4294967296;

export class Random {
    state: u32 = 0;

    constructor(seed: u32 = 0) {
        this.state = seed;
    }

    seed(value: u32): void {
        this.state = value;
    }

    next(): f64 {
        const state = this.state + 0x6d2b79f5;
        this.state = state;
        let mixed: u32 = (state ^ (state >> 15)) * (1 | state);
        mixed = (mixed + (mixed ^ (mixed >> 7)) * (61 | mixed)) ^ mixed;
        return <f64>(mixed ^ (mixed >> 14)) / TWO_TO_THE_32;
    }

    int(min: i32, max: i32): i32 {
        return <i32>Math.floor(this.next() * <f64>(max - min + 1)) + min;
    }

    nextSeed(): u32 {
        return <u32>(this.next() * TWO_TO_THE_32);
    }
}

function mixHash(hash: u32, value: u32): u32 {
    const mixed = (hash ^ value) * 0x9e3779b1;
    return mixed ^ (mixed >> 15);
}

export function hashCoords(seed: i32, salt: i32, cx: i32, cy: i32): u32 {
    let hash: u32 = 0x811c9dc5;
    hash = mixHash(hash, seed);
    hash = mixHash(hash, salt);
    hash = mixHash(hash, cx);
    hash = mixHash(hash, cy);
    hash = (hash ^ (hash >> 16)) * 0x85ebca6b;
    hash = (hash ^ (hash >> 13)) * 0xc2b2ae35;
    return hash ^ (hash >> 16);
}
