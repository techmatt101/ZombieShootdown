export const INPUT_MOVE_X: i32 = 0;
export const INPUT_MOVE_Y: i32 = 1;
export const INPUT_AIM_X: i32 = 2;
export const INPUT_AIM_Y: i32 = 3;
export const INPUT_FIRE: i32 = 4;
export const INPUT_INTERACT: i32 = 5;
export const INPUT_FIELDS: i32 = 8;

export const input = new StaticArray<f64>(INPUT_FIELDS);

export function clearInput(): void {
    for (let i = 0; i < INPUT_FIELDS; i++) {
        unchecked(input[i] = 0);
    }
}

export function isHeld(field: i32): bool {
    return unchecked(input[field]) !== 0;
}
