export const MOST_FLOORS : i32 = 64;
export const NUMBERS_PER_FLOOR : i32 = 2;

export class ZsFloorList {
    cells : Int32Array = new Int32Array(MOST_FLOORS * NUMBERS_PER_FLOOR);
    count : i32 = 0;

    clear() : void {
        this.count = 0;
    }

    add(cx : i32, cy : i32) : void {
        if (this.count === MOST_FLOORS) return;
        const at = this.count * NUMBERS_PER_FLOOR;
        this.cells[at] = cx;
        this.cells[at + 1] = cy;
        this.count++;
    }
}
