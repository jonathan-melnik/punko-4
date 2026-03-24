/**
 * Tetris-style blocker footprints: each entry is [dc, dr] (delta col, delta row) from the anchor cell.
 * Anchor is the top-left of the shape's bounding box in offset space (min dc, min dr) should be 0,0
 * so the first cell in the list is the anchor on the grid.
 */

/** Single cell */
export const BLOCK_SHAPE_1x1 = [[0, 0]];

/** Two cells stacked (1 column × 2 rows) */
export const BLOCK_SHAPE_1x2 = [
    [0, 0],
    [0, 1],
];

/** 2×1 horizontal bar */
export const BLOCK_SHAPE_2x1 = [
    [0, 0],
    [1, 0],
];

/**
 * L shape (3 wide top, stem down on the right):
 * ###
 * ..#
 */
export const BLOCK_SHAPE_L = [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
];

/**
 * Expand a grid def into relative [dc, dr] cells.
 * - New: `{ col, row, cells: [[dc,dr], ...] }`
 * - Legacy: `{ col, row, colSpan, rowSpan }` filled row-major
 * @returns {{ anchorCol: number, anchorRow: number, relativeCells: number[][] }}
 */
export function expandBlockerCells(def) {
    if (def?.cells && Array.isArray(def.cells) && def.cells.length > 0) {
        return {
            anchorCol: def.col ?? 0,
            anchorRow: def.row ?? 0,
            relativeCells: def.cells.map(c =>
                Array.isArray(c) ? [Number(c[0]), Number(c[1])] : [Number(c.dc), Number(c.dr)],
            ),
        };
    }
    const col = def?.col ?? 0;
    const row = def?.row ?? 0;
    const colSpan = Math.max(1, def?.colSpan ?? 1);
    const rowSpan = Math.max(1, def?.rowSpan ?? 1);
    const relativeCells = [];
    for (let dr = 0; dr < rowSpan; dr++) {
        for (let dc = 0; dc < colSpan; dc++) {
            relativeCells.push([dc, dr]);
        }
    }
    return { anchorCol: col, anchorRow: row, relativeCells };
}

/** Absolute grid coordinates for each cell */
export function toAbsoluteOccupiedCells(anchorCol, anchorRow, relativeCells) {
    return relativeCells.map(([dc, dr]) => ({
        col: anchorCol + dc,
        row: anchorRow + dr,
    }));
}

export function unionBoundingRect(rects) {
    if (!rects.length) return { x: 0, y: 0, width: 0, height: 0 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const r of rects) {
        minX = Math.min(minX, r.x);
        minY = Math.min(minY, r.y);
        maxX = Math.max(maxX, r.x + r.width);
        maxY = Math.max(maxY, r.y + r.height);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Outer boundary segments of a union of grid cells (orthogonal polygon edges).
 * @param {import("./MapGrid.js").MapGrid} grid
 * @param {{ col: number, row: number }[]} absoluteCells
 */
export function getOccupiedCellsBoundarySegments(grid, absoluteCells) {
    const key = (c, r) => `${c},${r}`;
    const occupied = new Set(absoluteCells.map(({ col, row }) => key(col, row)));
    const segments = [];

    for (const { col, row } of absoluteCells) {
        const r = grid.getRectFromCells({ col, row, colSpan: 1, rowSpan: 1 });
        const left = r.x;
        const right = r.x + r.width;
        const top = r.y;
        const bottom = r.y + r.height;

        if (!occupied.has(key(col - 1, row))) {
            segments.push({ start: { x: left, y: top }, end: { x: left, y: bottom } });
        }
        if (!occupied.has(key(col + 1, row))) {
            segments.push({ start: { x: right, y: top }, end: { x: right, y: bottom } });
        }
        if (!occupied.has(key(col, row - 1))) {
            segments.push({ start: { x: left, y: top }, end: { x: right, y: top } });
        }
        if (!occupied.has(key(col, row + 1))) {
            segments.push({ start: { x: left, y: bottom }, end: { x: right, y: bottom } });
        }
    }

    return segments;
}

/**
 * Max zombie visuals: full rectangles use (2*w-1)*(2*h-1) on the bbox (1×1→1, 2×1→3, …).
 * Polyominoes (L, T, …) only occupy part of the bbox — using the bbox alone would overcount
 * (e.g. L in a 3×2 box would be 15). In that case capacity = number of occupied cells.
 */
export function getVisualZombieCapacityFromRelativeCells(relativeCells) {
    if (!relativeCells.length) return 0;
    const cols = relativeCells.map(c => c[0]);
    const rows = relativeCells.map(c => c[1]);
    const colSpan = Math.max(...cols) - Math.min(...cols) + 1;
    const rowSpan = Math.max(...rows) - Math.min(...rows) + 1;
    const bboxCellCount = colSpan * rowSpan;
    const occupiedCount = relativeCells.length;
    if (occupiedCount < bboxCellCount) {
        return occupiedCount;
    }
    return (2 * colSpan - 1) * (2 * rowSpan - 1);
}
