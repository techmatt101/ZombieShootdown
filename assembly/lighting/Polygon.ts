const INITIAL_FLOATS: i32 = 128;

export class Polygon {
    points: StaticArray<f32> = new StaticArray<f32>(INITIAL_FLOATS);
    floats: i32 = 0;

    get pointCount(): i32 {
        return this.floats / 2;
    }

    clear(): void {
        this.floats = 0;
    }

    reserve(floats: i32): void {
        if (this.points.length >= floats) return;
        let capacity = this.points.length;
        while (capacity < floats) capacity *= 2;
        const grown = new StaticArray<f32>(capacity);
        memory.copy(changetype<usize>(grown), changetype<usize>(this.points), <usize>this.floats << 2);
        this.points = grown;
    }

    add(x: f32, y: f32): void {
        this.reserve(this.floats + 2);
        unchecked(this.points[this.floats++] = x);
        unchecked(this.points[this.floats++] = y);
    }

    copy(other: Polygon): void {
        this.reserve(other.floats);
        memory.copy(changetype<usize>(this.points), changetype<usize>(other.points), <usize>other.floats << 2);
        this.floats = other.floats;
    }

    static of(values: f32[]): Polygon {
        const polygon = new Polygon();
        for (let i = 0; i + 1 < values.length; i += 2) {
            polygon.add(values[i], values[i + 1]);
        }
        return polygon;
    }
}
