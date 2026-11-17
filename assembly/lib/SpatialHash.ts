const TABLE_SIZE: i32 = 8192;
const TABLE_MASK: i32 = TABLE_SIZE - 1;
const NO_ENTRY: i32 = -1;

export class SpatialHash<T> {
    private cellSize: f64;
    private cellColumn: StaticArray<i32> = new StaticArray<i32>(TABLE_SIZE);
    private cellRow: StaticArray<i32> = new StaticArray<i32>(TABLE_SIZE);
    private cellStamp: StaticArray<i32> = new StaticArray<i32>(TABLE_SIZE);
    private cellHead: StaticArray<i32> = new StaticArray<i32>(TABLE_SIZE);
    private cellTail: StaticArray<i32> = new StaticArray<i32>(TABLE_SIZE);
    private entryItem: i32[] = [];
    private entryNext: i32[] = [];
    private items: T[] = [];
    private lastQueryOf: i32[] = [];
    private entries: i32 = 0;
    private stamp: i32 = 1;
    private queryId: i32 = 0;
    found: T[] = [];

    constructor(cellSize: f64) {
        this.cellSize = cellSize;
    }

    clear(): void {
        this.stamp++;
        this.entries = 0;
        this.items.length = 0;
    }

    insert(item: T, minX: f64, minY: f64, maxX: f64, maxY: f64): void {
        const itemIndex = this.items.length;
        this.items.push(item);
        if (this.lastQueryOf.length < this.items.length) this.lastQueryOf.push(0);
        unchecked(this.lastQueryOf[itemIndex] = 0);
        const lastColumn = this.cellOf(maxX), lastRow = this.cellOf(maxY);
        for (let row = this.cellOf(minY); row <= lastRow; row++) {
            for (let column = this.cellOf(minX); column <= lastColumn; column++) {
                this.addEntry(itemIndex, column, row);
            }
        }
    }

    query(minX: f64, minY: f64, maxX: f64, maxY: f64): T[] {
        const found = this.found;
        found.length = 0;
        const queryId = ++this.queryId;
        const lastColumn = this.cellOf(maxX), lastRow = this.cellOf(maxY);
        for (let row = this.cellOf(minY); row <= lastRow; row++) {
            for (let column = this.cellOf(minX); column <= lastColumn; column++) {
                const cell = this.findCell(column, row);
                if (cell < 0) continue;
                let entry = unchecked(this.cellHead[cell]);
                while (entry !== NO_ENTRY) {
                    const itemIndex = unchecked(this.entryItem[entry]);
                    if (unchecked(this.lastQueryOf[itemIndex]) !== queryId) {
                        unchecked(this.lastQueryOf[itemIndex] = queryId);
                        found.push(unchecked(this.items[itemIndex]));
                    }
                    entry = unchecked(this.entryNext[entry]);
                }
            }
        }
        return found;
    }

    private addEntry(itemIndex: i32, column: i32, row: i32): void {
        const entry = this.entries++;
        if (this.entryItem.length < this.entries) {
            this.entryItem.push(0);
            this.entryNext.push(0);
        }
        unchecked(this.entryItem[entry] = itemIndex);
        unchecked(this.entryNext[entry] = NO_ENTRY);
        let cell = this.findCell(column, row);
        if (cell < 0) {
            cell = ~cell;
            unchecked(this.cellStamp[cell] = this.stamp);
            unchecked(this.cellColumn[cell] = column);
            unchecked(this.cellRow[cell] = row);
            unchecked(this.cellHead[cell] = entry);
        } else {
            unchecked(this.entryNext[this.cellTail[cell]] = entry);
        }
        unchecked(this.cellTail[cell] = entry);
    }

    private cellOf(position: f64): i32 {
        return <i32>Math.floor(position / this.cellSize);
    }

    private findCell(column: i32, row: i32): i32 {
        const hash: u32 = (<u32>column * 0x9e3779b1) ^ (<u32>row * 0x85ebca6b);
        let index = <i32>((hash ^ (hash >> 13)) & <u32>TABLE_MASK);
        const stamp = this.stamp;
        while (unchecked(this.cellStamp[index]) === stamp) {
            if (unchecked(this.cellColumn[index]) === column && unchecked(this.cellRow[index]) === row) return index;
            index = (index + 1) & TABLE_MASK;
        }
        return ~index;
    }
}
