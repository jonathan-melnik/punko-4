/**
 * Tetris-style blocker footprints: each entry is [dc, dr] (delta col, delta row) from the anchor cell.
 * Anchor is the top-left of the shape's bounding box in offset space (min dc, min dr) should be 0,0
 * so the first cell in the list is the anchor on the grid.
 *
 * Named footprints and zombie layouts live in `blocker-shape-catalog.js` (`BLOCKER_SHAPE_CATALOG`).
 */

/**
 * Translate so min(dc), min(dr) is 0,0 then sort lexicographically.
 * Use for stable fingerprints independent of anchor / cell order.
 * @param {number[][]} cells
 * @returns {number[][]}
 */
export function normalizeRelativeCells(cells) {
    if (!cells?.length) return [];
    let minDc = Infinity;
    let minDr = Infinity;
    for (const c of cells) {
        const dc = Number(c[0]);
        const dr = Number(c[1]);
        minDc = Math.min(minDc, dc);
        minDr = Math.min(minDr, dr);
    }
    return cells
        .map(c => [Number(c[0]) - minDc, Number(c[1]) - minDr])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

/**
 * Stable string key for a set of relative cells (order-independent).
 * @param {number[][]} cells
 */
export function getRelativeCellsFingerprint(cells) {
    return normalizeRelativeCells(cells)
        .map(p => `${p[0]},${p[1]}`)
        .join("|");
}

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
 * Build a single closed boundary loop from unordered boundary segments.
 * If multiple loops exist (e.g. disjoint outlines), returns the largest by area.
 * @param {{ start: {x:number,y:number}, end: {x:number,y:number} }[]} segments
 * @returns {{x:number,y:number}[]}
 */
export function getPrimaryBoundaryLoopFromSegments(segments) {
    if (!Array.isArray(segments) || segments.length === 0) return [];

    const vertexKey = (p) => `${p.x},${p.y}`;
    const edgeKey = (aKey, bKey) => (aKey < bKey ? `${aKey}|${bKey}` : `${bKey}|${aKey}`);
    const parseKey = (key) => {
        const [x, y] = key.split(",").map(Number);
        return { x, y };
    };

    const adjacency = new Map();
    for (const segment of segments) {
        const aKey = vertexKey(segment.start);
        const bKey = vertexKey(segment.end);
        if (!adjacency.has(aKey)) adjacency.set(aKey, new Set());
        if (!adjacency.has(bKey)) adjacency.set(bKey, new Set());
        adjacency.get(aKey).add(bKey);
        adjacency.get(bKey).add(aKey);
    }

    const visitedEdges = new Set();
    const loops = [];

    for (const [startKey, neighbors] of adjacency) {
        for (const nextKey of neighbors) {
            const startEdge = edgeKey(startKey, nextKey);
            if (visitedEdges.has(startEdge)) continue;

            const loopKeys = [startKey];
            let prevKey = startKey;
            let currentKey = nextKey;
            visitedEdges.add(startEdge);

            let guard = 0;
            const maxSteps = Math.max(16, segments.length * 4);
            while (guard < maxSteps) {
                guard += 1;
                loopKeys.push(currentKey);
                if (currentKey === startKey) break;

                const nextNeighbors = adjacency.get(currentKey);
                if (!nextNeighbors || nextNeighbors.size === 0) break;

                let candidate = null;
                for (const candidateKey of nextNeighbors) {
                    if (candidateKey !== prevKey) {
                        candidate = candidateKey;
                        break;
                    }
                }
                if (!candidate) break;

                visitedEdges.add(edgeKey(currentKey, candidate));
                prevKey = currentKey;
                currentKey = candidate;
            }

            if (loopKeys.length >= 4 && loopKeys[0] === loopKeys[loopKeys.length - 1]) {
                loopKeys.pop(); // Keep vertices unique; loop is implicitly closed.
                loops.push(loopKeys.map(parseKey));
            }
        }
    }

    if (!loops.length) return [];

    const polygonSignedArea = (points) => {
        let area2 = 0;
        for (let i = 0; i < points.length; i++) {
            const a = points[i];
            const b = points[(i + 1) % points.length];
            area2 += a.x * b.y - b.x * a.y;
        }
        return area2 / 2;
    };

    let bestLoop = loops[0];
    let bestAbsArea = Math.abs(polygonSignedArea(bestLoop));
    for (let i = 1; i < loops.length; i++) {
        const area = Math.abs(polygonSignedArea(loops[i]));
        if (area > bestAbsArea) {
            bestLoop = loops[i];
            bestAbsArea = area;
        }
    }

    return bestLoop;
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
