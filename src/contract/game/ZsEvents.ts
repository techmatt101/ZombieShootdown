export enum ZsEvent {
    GAME_OVER = 3,
    WAVE_STARTED = 4,
}

export const NUMBERS_PER_EVENT : i32 = 4;
const MAX_EVENTS : i32 = 256;

export class ZsEvents {
    numbers : Float64Array = new Float64Array(MAX_EVENTS * NUMBERS_PER_EVENT);
    count : i32 = 0;

    push(type : ZsEvent, a : number, b : number, c : number) : void {
        if (this.count === MAX_EVENTS) return;
        const at = this.count * NUMBERS_PER_EVENT;
        const numbers = this.numbers;
        numbers[at] = type;
        numbers[at + 1] = a;
        numbers[at + 2] = b;
        numbers[at + 3] = c;
        this.count++;
    }

    clear() : void {
        this.count = 0;
    }
}
