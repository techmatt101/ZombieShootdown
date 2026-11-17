export enum DebugShape {
    CIRCLE,
    RECT,
    LINE,
    MARKER,
    CONE,
    DOT,
}

export enum DebugColour {
    UNTOUCHED,
    TOUCHING,
    SIGHT,
    LIGHT,
    SEEING,
    SEARCHING,
    WANDERING,
    CAMERA,
}

export const FLOATS_PER_SHAPE: i32 = 8;
const OPAQUE: f32 = 1;
const INITIAL_SHAPES: i32 = 8192;

export class DebugShapes {
    data: StaticArray<f32> = new StaticArray<f32>(INITIAL_SHAPES * FLOATS_PER_SHAPE);
    count: i32 = 0;
    colour: DebugColour = DebugColour.UNTOUCHED;
    alpha: f32 = OPAQUE;

    clear(): void {
        this.count = 0;
    }

    use(colour: DebugColour, alpha: f32 = OPAQUE): DebugShapes {
        this.colour = colour;
        this.alpha = alpha;
        return this;
    }

    circle(x: f64, y: f64, radius: f64): void {
        this.add(DebugShape.CIRCLE, x, y, radius, 0, 0);
    }

    rect(left: f64, top: f64, width: f64, height: f64): void {
        this.add(DebugShape.RECT, left, top, width, height, 0);
    }

    line(fromX: f64, fromY: f64, toX: f64, toY: f64): void {
        this.add(DebugShape.LINE, fromX, fromY, toX, toY, 0);
    }

    marker(x: f64, y: f64, size: f64): void {
        this.add(DebugShape.MARKER, x, y, size, 0, 0);
    }

    cone(x: f64, y: f64, radius: f64, fromAngle: f64, toAngle: f64): void {
        this.add(DebugShape.CONE, x, y, radius, fromAngle, toAngle);
    }

    dot(x: f64, y: f64, radius: f64): void {
        this.add(DebugShape.DOT, x, y, radius, 0, 0);
    }

    private add(shape: DebugShape, a: f64, b: f64, c: f64, d: f64, e: f64): void {
        if ((this.count + 1) * FLOATS_PER_SHAPE > this.data.length) {
            const grown = new StaticArray<f32>(this.data.length * 2);
            memory.copy(changetype<usize>(grown), changetype<usize>(this.data), <usize>this.data.length << 2);
            this.data = grown;
        }
        const offset = this.count * FLOATS_PER_SHAPE;
        const data = this.data;
        unchecked(data[offset] = <f32>shape);
        unchecked(data[offset + 1] = <f32>this.colour);
        unchecked(data[offset + 2] = this.alpha);
        unchecked(data[offset + 3] = <f32>a);
        unchecked(data[offset + 4] = <f32>b);
        unchecked(data[offset + 5] = <f32>c);
        unchecked(data[offset + 6] = <f32>d);
        unchecked(data[offset + 7] = <f32>e);
        this.count++;
    }
}
