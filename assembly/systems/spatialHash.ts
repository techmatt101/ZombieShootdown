import { MAX_ENTITIES } from '../entities/store';

const CELL_SIZE: f64 = 96;
const TABLE_SIZE: i32 = 8192;
const TABLE_MASK: i32 = TABLE_SIZE - 1;
const MAX_ENTRIES: i32 = 32768;
const NO_ENTRY: i32 = -1;

const cellColumn = new StaticArray<i32>(TABLE_SIZE);
const cellRow = new StaticArray<i32>(TABLE_SIZE);
const cellStamp = new StaticArray<i32>(TABLE_SIZE);
const cellHead = new StaticArray<i32>(TABLE_SIZE);
const cellTail = new StaticArray<i32>(TABLE_SIZE);
const entryItem = new StaticArray<i32>(MAX_ENTRIES);
const entryNext = new StaticArray<i32>(MAX_ENTRIES);
const lastQueryOf = new StaticArray<i32>(MAX_ENTITIES);
let entries: i32 = 0;
let stamp: i32 = 1;
let queryId: i32 = 0;

export const found = new StaticArray<i32>(MAX_ENTITIES);
let foundCount: i32 = 0;

export function clearHash(): void {
    stamp++;
    entries = 0;
}

function cellOf(position: f64): i32 {
    return <i32>Math.floor(position / CELL_SIZE);
}

function indexOf(column: i32, row: i32): i32 {
    const hash: u32 = (<u32>column * 0x9e3779b1) ^ (<u32>row * 0x85ebca6b);
    return <i32>((hash ^ (hash >> 13)) & <u32>TABLE_MASK);
}

function findCell(column: i32, row: i32): i32 {
    let index = indexOf(column, row);
    while (unchecked(cellStamp[index]) === stamp) {
        if (unchecked(cellColumn[index]) === column && unchecked(cellRow[index]) === row) return index;
        index = (index + 1) & TABLE_MASK;
    }
    return ~index;
}

export function insert(item: i32, minX: f64, minY: f64, maxX: f64, maxY: f64): void {
    const lastColumn = cellOf(maxX), lastRow = cellOf(maxY);
    for (let row = cellOf(minY); row <= lastRow; row++) {
        for (let column = cellOf(minX); column <= lastColumn; column++) {
            if (entries === MAX_ENTRIES) return;
            const entry = entries++;
            unchecked(entryItem[entry] = item);
            unchecked(entryNext[entry] = NO_ENTRY);
            let cell = findCell(column, row);
            if (cell < 0) {
                cell = ~cell;
                unchecked(cellStamp[cell] = stamp);
                unchecked(cellColumn[cell] = column);
                unchecked(cellRow[cell] = row);
                unchecked(cellHead[cell] = entry);
            } else {
                unchecked(entryNext[cellTail[cell]] = entry);
            }
            unchecked(cellTail[cell] = entry);
        }
    }
}

export function query(minX: f64, minY: f64, maxX: f64, maxY: f64): i32 {
    queryId++;
    foundCount = 0;
    const lastColumn = cellOf(maxX), lastRow = cellOf(maxY);
    for (let row = cellOf(minY); row <= lastRow; row++) {
        for (let column = cellOf(minX); column <= lastColumn; column++) {
            const cell = findCell(column, row);
            if (cell < 0) continue;
            let entry = unchecked(cellHead[cell]);
            while (entry !== NO_ENTRY) {
                const item = unchecked(entryItem[entry]);
                if (unchecked(lastQueryOf[item]) !== queryId) {
                    unchecked(lastQueryOf[item] = queryId);
                    unchecked(found[foundCount++] = item);
                }
                entry = unchecked(entryNext[entry]);
            }
        }
    }
    return foundCount;
}
