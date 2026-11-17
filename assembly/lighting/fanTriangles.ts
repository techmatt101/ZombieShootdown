const VERTICES_PER_TRIANGLE: i32 = 3;
const FLOATS_PER_VERTEX: i32 = 2;

export function fanFloatCount(polygonFloats: i32): i32 {
    return (polygonFloats / 2) * VERTICES_PER_TRIANGLE * FLOATS_PER_VERTEX;
}

export function fanTriangles(originX: f32, originY: f32, points: StaticArray<f32>, floats: i32, out: StaticArray<f32>, offset: i32): i32 {
    const lastPoint = floats - 2;
    let next = offset;
    for (let i = 0; i < floats; i += 2) {
        const following = i === lastPoint ? 0 : i + 2;
        unchecked(out[next++] = originX);
        unchecked(out[next++] = originY);
        unchecked(out[next++] = points[i]);
        unchecked(out[next++] = points[i + 1]);
        unchecked(out[next++] = points[following]);
        unchecked(out[next++] = points[following + 1]);
    }
    return next;
}
