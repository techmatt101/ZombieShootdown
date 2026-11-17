export function polygonOf(values: f32[]): StaticArray<f32> {
    return StaticArray.fromArray<f32>(values);
}

export function isInsidePolygon(points: StaticArray<f32>, floats: i32, x: f64, y: f64): bool {
    let inside = false;
    for (let i = 0, j = floats - 2; i < floats; j = i, i += 2) {
        const yi = <f64>points[i + 1], yj = <f64>points[j + 1], xi = <f64>points[i], xj = <f64>points[j];
        const crosses = (yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi;
        if (crosses) inside = !inside;
    }
    return inside;
}

export function seenPixels(mask: StaticArray<u8>): i32 {
    let seen = 0;
    for (let i = 0; i < mask.length; i++) {
        if (mask[i] > 0) seen++;
    }
    return seen;
}

export function openRows(size: i32): string[] {
    const rows: string[] = [];
    for (let i = 0; i < size; i++) rows.push('.'.repeat(size));
    return rows;
}
