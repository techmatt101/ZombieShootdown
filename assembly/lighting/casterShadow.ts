export const SHADOW_ARC_SEGMENTS: i32 = 4;
const VERTICES_PER_SEGMENT: i32 = 6;
const FLOATS_PER_VERTEX: i32 = 2;
export const FLOATS_PER_CASTER_SHADOW: i32 = SHADOW_ARC_SEGMENTS * VERTICES_PER_SEGMENT * FLOATS_PER_VERTEX;
const LONGEST_SHADOW_IN_LIGHT_RADII: f64 = 4;

export function casterShadow(lightX: f64, lightY: f64, lightRadius: f64, x: f64, y: f64, radius: f64, out: StaticArray<f32>, offset: i32): i32 {
    const towardsX = x - lightX, towardsY = y - lightY;
    const distance = Math.hypot(towardsX, towardsY);
    if (distance <= radius || distance - radius >= lightRadius) return offset;

    const awayFromLight = Math.atan2(towardsY, towardsX);
    const tangentAngle = Math.asin(radius / distance);
    const arcHalfSpan = Math.PI / 2 + tangentAngle;
    const reach = Math.min(lightRadius / Math.cos(tangentAngle), lightRadius * LONGEST_SHADOW_IN_LIGHT_RADII);

    let written = offset;
    let nearX: f64 = 0, nearY: f64 = 0, farX: f64 = 0, farY: f64 = 0;
    for (let i = 0; i <= SHADOW_ARC_SEGMENTS; i++) {
        const angle = awayFromLight - arcHalfSpan + (2 * arcHalfSpan * <f64>i) / <f64>SHADOW_ARC_SEGMENTS;
        const edgeX = x + Math.cos(angle) * radius, edgeY = y + Math.sin(angle) * radius;
        const rayX = edgeX - lightX, rayY = edgeY - lightY;
        const rayScale = reach / Math.hypot(rayX, rayY);
        const castX = lightX + rayX * rayScale, castY = lightY + rayY * rayScale;
        if (i > 0) {
            written = writeQuad(out, written, nearX, nearY, edgeX, edgeY, castX, castY, farX, farY);
        }
        nearX = edgeX;
        nearY = edgeY;
        farX = castX;
        farY = castY;
    }
    return written;
}

function writeQuad(out: StaticArray<f32>, offset: i32, ax: f64, ay: f64, bx: f64, by: f64, cx: f64, cy: f64, dx: f64, dy: f64): i32 {
    unchecked(out[offset] = <f32>ax);
    unchecked(out[offset + 1] = <f32>ay);
    unchecked(out[offset + 2] = <f32>bx);
    unchecked(out[offset + 3] = <f32>by);
    unchecked(out[offset + 4] = <f32>cx);
    unchecked(out[offset + 5] = <f32>cy);
    unchecked(out[offset + 6] = <f32>ax);
    unchecked(out[offset + 7] = <f32>ay);
    unchecked(out[offset + 8] = <f32>cx);
    unchecked(out[offset + 9] = <f32>cy);
    unchecked(out[offset + 10] = <f32>dx);
    unchecked(out[offset + 11] = <f32>dy);
    return offset + VERTICES_PER_SEGMENT * FLOATS_PER_VERTEX;
}
