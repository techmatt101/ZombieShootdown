export function float32sOf(numbers : number[]) : Float32Array {
    const out = new Float32Array(numbers.length);
    for (let i = 0; i < numbers.length; i++) out[i] = numbers[i] as f32;
    return out;
}
