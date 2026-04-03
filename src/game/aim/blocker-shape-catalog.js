/**
 * Blocker shape catalog — one object per shape: footprint (`cells`) + zombie layout (`positions` only).
 * Match at runtime is by fingerprint of `cells` (order-independent), or set `shapeId` on the grid def.
 *
 * `cells`: [dc, dr][] from anchor (same as grid `cells` in defs).
 * `positions`:
 *   - { kind: 'slots', items, zzVRange?, zzHRange? } — max zombies = `items.length`
 *       • bbox: { type:'bbox', u, v }
 *       • cell: { type:'cell', dc, dr, u?, v?, zz?: 'v'|'h' } — `zz` only on `cell`; at most one tag
 *         — `zz:'v'`: column-style zig-zag on **X** among tagged cells in slot order (random like bbox_col)
 *         — `zz:'h'`: row-style zig-zag on **Y** among tagged cells in slot order (random like bbox_row)
 *       Optional `zzVRange` / `zzHRange` `{ min, max }` override defaults for those groups.
 *   - { kind: 'bbox_row', maxZombies, padH?, padV?, zigZagY?: { min, max } }
 *       — optional alternating Y (design px): each blocker spawn picks random magnitude in [min,max]
 *         and random which parity is + / − (still zig-zag: 0,2,4 vs 1,3,5).
 *   - { kind: 'bbox_col', …, zigZagX?: { min, max } } — same for X on columns
 *   - { kind: 'bbox_grid', cols, rows, maxZombies, padH?, padV? }
 *   - { kind: 'bbox_ring', maxZombies, padH?, padV? } — ring + center at full count:
 *       count 1 ⇒ center; 2–8 ⇒ evenly on a circle; 9 ⇒ eight on circle + one center (center last)
 *
 * @typedef {object} BlockerShapeDefinition
 * @property {string} id — use as `shapeId` on defs; also fingerprint lookup target
 * @property {number[][]} cells
 * @property {object} positions
 * @property {{ x?: number, y?: number }} [healthLabelOffset] — design px added to default health label position; omitted ⇒ 0,0
 */

import { getRelativeCellsFingerprint, getVisualZombieCapacityFromRelativeCells } from "./blocker-shapes.js";

const PAD_H = 0.1;
const PAD_V = 0.12;

/** Zig-zag strength range (design px); actual offset is random per blocker when positions are built. */
const ZIGZAG_ROW_RANGE = { min: 4, max: 6 };
const ZIGZAG_COL_RANGE = { min: 4, max: 6 };

/** Nudge zombie spines downward (design px) so they sit slightly below layout anchor. */
const BLOCKER_ZOMBIE_Y_OFFSET = 10;

function applyBlockerZombieYOffset(positions) {
    if (!BLOCKER_ZOMBIE_Y_OFFSET) return positions;
    return positions.map(p => ({ x: p.x, y: p.y + BLOCKER_ZOMBIE_Y_OFFSET }));
}

/** Values must match {@link BLOCKER_SHAPE_CATALOG} `id` fields. */
export const BlockerShapeId = Object.freeze({
    CELL_1x1: "cell_1x1",
    ROW_2: "row_2",
    ROW_3: "row_3",
    ROW_4: "row_4",
    ROW_5: "row_5",
    COL_2: "col_2",
    COL_3: "col_3",
    COL_4: "col_4",
    CORNER_R0: "corner_r0",
    CORNER_R1: "corner_r1",
    CORNER_R2: "corner_r2",
    CORNER_R3: "corner_r3",
    S_ZIG_13: "s_zig_13",
    S_ZIG_14: "s_zig_14",
    T_15: "t_15",
    T_16: "t_16",
    L_4_R0: "l_4_r0",
    L_4_R1: "l_4_r1",
    L_4_R2: "l_4_r2",
    L_4_R3: "l_4_r3",
    L_INV_4_R0: "l_inv_4_r0",
    L_INV_4_R1: "l_inv_4_r1",
    L_INV_4_R2: "l_inv_4_r2",
    L_INV_4_R3: "l_inv_4_r3",
    CIRCLE_2x2: "circle_2x2",
    SQUARE_2x2: "square_2x2",
    UNKNOWN: "unknown",
});


/**
 * All blocker footprints and their zombie layouts in one list — add or edit entries here only.
 * @type {BlockerShapeDefinition[]}
 */
export const BLOCKER_SHAPE_CATALOG = [
    {
        id: BlockerShapeId.CELL_1x1,
        cells: [[0, 0]],
        positions: { kind: "slots", items: [{ type: "bbox", u: 0.5, v: 0.55 }] },
    },
    {
        id: BlockerShapeId.ROW_2,
        cells: [
            [0, 0],
            [1, 0],
        ],
        positions: {
            kind: "bbox_row",
            maxZombies: 3,
            padH: PAD_H,
            padV: PAD_V,
            zigZagY: ZIGZAG_ROW_RANGE,
        },
    },
    {
        id: BlockerShapeId.ROW_3,
        cells: [
            [0, 0],
            [1, 0],
            [2, 0],
        ],
        positions: {
            kind: "bbox_row",
            maxZombies: 5,
            padH: PAD_H,
            padV: PAD_V,
            zigZagY: ZIGZAG_ROW_RANGE,
        },
    },
    {
        id: BlockerShapeId.ROW_4,
        cells: [
            [0, 0],
            [1, 0],
            [2, 0],
            [3, 0],
        ],
        positions: {
            kind: "bbox_row",
            maxZombies: 7,
            padH: PAD_H,
            padV: PAD_V,
            zigZagY: ZIGZAG_ROW_RANGE,
        },
    },
    {
        id: BlockerShapeId.ROW_5,
        cells: [
            [0, 0],
            [1, 0],
            [2, 0],
            [3, 0],
            [4, 0],
        ],
        positions: {
            kind: "bbox_row",
            maxZombies: 9,
            padH: PAD_H,
            padV: PAD_V,
            zigZagY: ZIGZAG_ROW_RANGE,
        },
    },
    {
        id: BlockerShapeId.COL_2,
        cells: [
            [0, 0],
            [0, 1],
        ],
        positions: {
            kind: "bbox_col",
            maxZombies: 3,
            padH: PAD_H,
            padV: PAD_V,
            zigZagX: ZIGZAG_COL_RANGE,
        },
        healthLabelOffset: { y: 15 }
    },
    {
        id: BlockerShapeId.COL_3,
        cells: [
            [0, 0],
            [0, 1],
            [0, 2],
        ],
        positions: {
            kind: "bbox_col",
            maxZombies: 5,
            padH: PAD_H,
            padV: PAD_V,
            zigZagX: ZIGZAG_COL_RANGE,
        },
    },
    {
        id: BlockerShapeId.COL_4,
        cells: [
            [0, 0],
            [0, 1],
            [0, 2],
            [0, 3],
        ],
        positions: {
            kind: "bbox_col",
            maxZombies: 7,
            padH: PAD_H,
            padV: PAD_V,
            zigZagX: ZIGZAG_COL_RANGE,
        },
    },
    {
        id: BlockerShapeId.CORNER_R0,
        cells: [
            [0, 0],
            [0, 1],
            [1, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 1, dr: 1 },
            ],
        },
        healthLabelOffset: { x: 0, y: 25 },
    },
    {
        id: BlockerShapeId.CORNER_R1,
        cells: [
            [0, 0],
            [1, 0],
            [1, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 1, dr: 0 },
                { type: "cell", dc: 1, dr: 1 },
            ],
        },
        healthLabelOffset: { x: 0, y: 25 },
    },
    {
        id: BlockerShapeId.CORNER_R2,
        cells: [
            [0, 0],
            [1, 0],
            [0, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 1, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
            ],
        },
    },
    {
        id: BlockerShapeId.CORNER_R3,
        cells: [
            [1, 0],
            [0, 1],
            [1, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 1, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 1, dr: 1 },
            ],
        },
        healthLabelOffset: { x: 0, y: 25 },
    },
    {
        id: BlockerShapeId.S_ZIG_13,
        cells: [
            [0, 0],
            [0, 1],
            [1, 1],
            [0, 2],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 1, dr: 1 },
                { type: "cell", dc: 0, dr: 2 },
            ],
        },
        healthLabelOffset: { x: 0, y: 20 },
    },
    {
        id: BlockerShapeId.S_ZIG_14,
        cells: [
            [1, 0],
            [0, 1],
            [1, 1],
            [1, 2],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 1, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 1, dr: 1 },
                { type: "cell", dc: 1, dr: 2 },
            ],
        },
        healthLabelOffset: { x: 5, y: 45 },
    },
    {
        id: BlockerShapeId.T_15,
        cells: [
            [0, 0],
            [1, 0],
            [2, 0],
            [1, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 1, dr: 0 },
                { type: "cell", dc: 2, dr: 0 },
                { type: "cell", dc: 1, dr: 1 },
            ],
        },
        healthLabelOffset: { x: 0, y: 15 },
    },
    {
        id: BlockerShapeId.T_16,
        cells: [
            [1, 0],
            [0, 1],
            [1, 1],
            [2, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 1, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 1, dr: 1 },
                { type: "cell", dc: 2, dr: 1 },
            ],
        },
        healthLabelOffset: { x: 0, y: 15 },
    },
    {
        id: BlockerShapeId.L_4_R0,
        cells: [
            [0, 0],
            [0, 1],
            [0, 2],
            [1, 2],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 0, dr: 2 },
                { type: "cell", dc: 1, dr: 2 },
            ],
        },
        healthLabelOffset: { x: 0, y: 70 },
    },
    {
        id: BlockerShapeId.L_4_R1,
        cells: [
            [1, 0],
            [1, 1],
            [1, 2],
            [0, 2],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 1, dr: 0 },
                { type: "cell", dc: 1, dr: 1 },
                { type: "cell", dc: 1, dr: 2 },
                { type: "cell", dc: 0, dr: 2 },
            ],
        },
    },
    {
        id: BlockerShapeId.CIRCLE_2x2,
        cells: [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
        ],
        positions: { kind: "bbox_ring", maxZombies: 9, padH: 0.08, padV: 0.1 },
        healthLabelOffset: { y: 50 },
    },
    {
        id: BlockerShapeId.SQUARE_2x2,
        cells: [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
        ],
        positions: { kind: "bbox_ring", maxZombies: 9, padH: 0.08, padV: 0.1 },
        healthLabelOffset: { y: 15 },
    },
    {
        id: BlockerShapeId.L_4_R2,
        cells: [
            [0, 0],
            [1, 0],
            [2, 0],
            [2, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0, zz: "h" },
                { type: "cell", dc: 0, dr: 0, u: 1, zz: "h" },
                { type: "cell", dc: 1, dr: 0, zz: "h" },
                { type: "cell", dc: 1, dr: 0, u: 1, zz: "h" },
                { type: "cell", dc: 2, dr: 0, zz: "h" },
                { type: "cell", dc: 2, dr: 0, v: 1 },
                { type: "cell", dc: 2, dr: 1, zz: "v" },
            ],
        },
    },
    {
        id: BlockerShapeId.L_4_R3,
        cells: [
            [0, 0],
            [1, 0],
            [2, 0],
            [0, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0, zz: "h" },
                { type: "cell", dc: 0, dr: 0, u: 1, zz: "h" },
                { type: "cell", dc: 1, dr: 0, zz: "h" },
                { type: "cell", dc: 1, dr: 0, u: 1, zz: "h" },
                { type: "cell", dc: 2, dr: 0, zz: "h" },
                { type: "cell", dc: 0, dr: 0, v: 1 },
                { type: "cell", dc: 0, dr: 1, zz: "v" },
            ],
        },
    },
    {
        id: BlockerShapeId.L_INV_4_R0,
        cells: [
            [0, 1],
            [1, 1],
            [2, 1],
            [2, 0],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 1, dr: 1 },
                { type: "cell", dc: 2, dr: 1 },
                { type: "cell", dc: 2, dr: 0 },
            ],
        },
    },
    {
        id: BlockerShapeId.L_INV_4_R1,
        cells: [
            [0, 0],
            [1, 0],
            [1, 1],
            [1, 2],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 1, dr: 0 },
                { type: "cell", dc: 1, dr: 1 },
                { type: "cell", dc: 1, dr: 2 },
            ],
        },
    },
    {
        id: BlockerShapeId.L_INV_4_R2,
        cells: [
            [0, 0],
            [0, 1],
            [1, 1],
            [2, 1],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 1, dr: 1 },
                { type: "cell", dc: 2, dr: 1 },
            ],
        },
        healthLabelOffset: { x: -25, y: 20 },
    },
    {
        id: BlockerShapeId.L_INV_4_R3,
        cells: [
            [0, 0],
            [0, 1],
            [0, 2],
            [1, 0],
        ],
        positions: {
            kind: "slots",
            items: [
                { type: "cell", dc: 0, dr: 0 },
                { type: "cell", dc: 0, dr: 1 },
                { type: "cell", dc: 0, dr: 2 },
                { type: "cell", dc: 1, dr: 0 },
            ],
        },
    },
];

/**
 * Max zombies for health scaling from a layout spec.
 * - `slots`: `items.length`
 * - `bbox_row` / `bbox_col` / `bbox_grid` / `bbox_ring`: `maxZombies`
 * @param {object} positions
 */
export function getMaxZombiesFromPositions(positions) {
    if (!positions?.kind) return 0;
    if (positions.kind === "slots") {
        const n = positions.items?.length ?? 0;
        if (n < 1) {
            throw new Error('blocker positions: kind "slots" requires at least one item');
        }
        return n;
    }
    if (
        positions.kind === "bbox_row" ||
        positions.kind === "bbox_col" ||
        positions.kind === "bbox_grid" ||
        positions.kind === "bbox_ring"
    ) {
        const n = positions.maxZombies;
        if (typeof n !== "number" || n < 1 || !Number.isFinite(n)) {
            throw new Error(`blocker positions (${positions.kind}) requires finite maxZombies >= 1`);
        }
        return Math.floor(n);
    }
    return 0;
}

for (const d of BLOCKER_SHAPE_CATALOG) {
    getMaxZombiesFromPositions(d.positions);
}



const _catalogIds = new Set(BLOCKER_SHAPE_CATALOG.map(d => d.id));
for (const v of Object.values(BlockerShapeId)) {
    if (v !== BlockerShapeId.UNKNOWN && !_catalogIds.has(v)) {
        throw new Error(`blocker-shape-catalog: BlockerShapeId references missing catalog id "${v}"`);
    }
}

const FINGERPRINT_TO_ID = new Map(
    BLOCKER_SHAPE_CATALOG.map(d => [getRelativeCellsFingerprint(d.cells), d.id]),
);

const CATALOG_BY_ID = new Map(BLOCKER_SHAPE_CATALOG.map(d => [d.id, d]));

/**
 * Footprint `cells` for a grid def — use with `{ col, row, cells: getBlockerCatalogCells(BlockerShapeId.…) }`.
 * @param {string} id — catalog entry id (e.g. {@link BlockerShapeId.L_4_R2})
 * @returns {number[][]}
 */
export function getBlockerCatalogCells(id) {
    const d = CATALOG_BY_ID.get(id);
    if (!d) {
        throw new Error(`Unknown blocker catalog id: ${id}`);
    }
    return d.cells;
}

function normalizeHealthLabelOffset(offset) {
    if (!offset || typeof offset !== "object") return { x: 0, y: 0 };
    const x = Number(offset.x);
    const y = Number(offset.y);
    return {
        x: Number.isFinite(x) ? x : 0,
        y: Number.isFinite(y) ? y : 0,
    };
}

/** @type {Record<string, { positions: object, healthLabelOffset: { x: number, y: number } }>} */
export const BLOCKER_ZOMBIE_LAYOUTS = Object.fromEntries(
    BLOCKER_SHAPE_CATALOG.map(d => [
        d.id,
        { positions: d.positions, healthLabelOffset: normalizeHealthLabelOffset(d.healthLabelOffset) },
    ]),
);

/**
 * @param {number[][]} relativeCells
 * @returns {string}
 */
export function getBlockerShapeIdFromCells(relativeCells) {
    const key = getRelativeCellsFingerprint(relativeCells);
    return FINGERPRINT_TO_ID.get(key) ?? BlockerShapeId.UNKNOWN;
}

/**
 * Health label position tweak for a blocker shape (catalog or fingerprint).
 * @param {string | null | undefined} shapeId
 * @param {number[][]} relativeCells
 * @returns {{ x: number, y: number }}
 */
export function getBlockerHealthLabelOffset(shapeId, relativeCells) {
    let id = shapeId;
    if (!id || !BLOCKER_ZOMBIE_LAYOUTS[id]) {
        id = getBlockerShapeIdFromCells(relativeCells);
    }
    const layout = BLOCKER_ZOMBIE_LAYOUTS[id];
    if (!layout?.healthLabelOffset) return { x: 0, y: 0 };
    return layout.healthLabelOffset;
}

const DEFAULT_PAD_H = 0.1;
const DEFAULT_PAD_V = 0.12;

function clampPad(rect, padHFrac, padVFrac) {
    const horizontalPadding = Math.max(6, rect.width * padHFrac);
    const verticalPadding = Math.max(6, rect.height * padVFrac);
    return { horizontalPadding, verticalPadding };
}

/**
 * One random zig-zag pair per call: [+m, −m] with m ∈ [min,max] and random sign flip
 * (so parity 0 vs 1 can be “up first” or “down first”).
 * @param {{ min: number, max: number } | null | undefined} spec
 * @returns {[number, number] | null}
 */
function sampleRandomZigZagPair(spec) {
    if (!spec || typeof spec !== "object") return null;
    const min = Number(spec.min);
    const max = Number(spec.max);
    if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    const magnitude = lo + Math.random() * (hi - lo);
    const flip = Math.random() < 0.5 ? 1 : -1;
    const first = flip * magnitude;
    return [first, -first];
}

function alternatingZigZagOffset(pair, index) {
    if (!pair || pair.length < 2) return 0;
    return pair[index % 2];
}

function expandBboxRow(
    count,
    rect,
    padHFrac = DEFAULT_PAD_H,
    padVFrac = DEFAULT_PAD_V,
    zigZagY = null,
) {
    const zigPair = sampleRandomZigZagPair(zigZagY);
    const { horizontalPadding, verticalPadding } = clampPad(rect, padHFrac, padVFrac);
    const usableWidth = Math.max(1, rect.width - horizontalPadding * 2);
    const usableHeight = Math.max(1, rect.height - verticalPadding * 2);
    const baseY = rect.y + verticalPadding + usableHeight * 0.5;
    const positions = [];
    for (let i = 0; i < count; i++) {
        const x = rect.x + horizontalPadding + ((i + 0.5) / count) * usableWidth;
        const y = baseY + alternatingZigZagOffset(zigPair, i);
        positions.push({ x, y });
    }
    return positions;
}

function expandBboxCol(
    count,
    rect,
    padHFrac = DEFAULT_PAD_H,
    padVFrac = DEFAULT_PAD_V,
    zigZagX = null,
) {
    const zigPair = sampleRandomZigZagPair(zigZagX);
    const { horizontalPadding, verticalPadding } = clampPad(rect, padHFrac, padVFrac);
    const usableWidth = Math.max(1, rect.width - horizontalPadding * 2);
    const usableHeight = Math.max(1, rect.height - verticalPadding * 2);
    const baseX = rect.x + horizontalPadding + usableWidth * 0.5;
    const positions = [];
    for (let i = 0; i < count; i++) {
        const x = baseX + alternatingZigZagOffset(zigPair, i);
        const y = rect.y + verticalPadding + ((i + 0.5) / count) * usableHeight;
        positions.push({ x, y });
    }
    return positions;
}

function expandBboxGrid(count, rect, cols, rows, padHFrac = DEFAULT_PAD_H, padVFrac = DEFAULT_PAD_V) {
    const { horizontalPadding, verticalPadding } = clampPad(rect, padHFrac, padVFrac);
    const usableWidth = Math.max(1, rect.width - horizontalPadding * 2);
    const usableHeight = Math.max(1, rect.height - verticalPadding * 2);
    const positions = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            positions.push({
                x: rect.x + horizontalPadding + ((c + 0.5) / cols) * usableWidth,
                y: rect.y + verticalPadding + ((r + 0.5) / rows) * usableHeight,
            });
        }
    }
    return positions.slice(0, count);
}

/** Ring in padded bbox; uniform circle radius from min(usable w,h). Top at index 0 (−π/2). */
function expandBboxRing(count, rect, padHFrac = DEFAULT_PAD_H, padVFrac = DEFAULT_PAD_V) {
    const { horizontalPadding, verticalPadding } = clampPad(rect, padHFrac, padVFrac);
    const usableWidth = Math.max(1, rect.width - horizontalPadding * 2);
    const usableHeight = Math.max(1, rect.height - verticalPadding * 2);
    const cx = rect.x + horizontalPadding + usableWidth * 0.5;
    const cy = rect.y + verticalPadding + usableHeight * 0.5;
    const maxR = Math.min(usableWidth, usableHeight) * 0.5;
    const r = maxR * 0.74;

    if (count <= 0) return [];
    if (count === 1) {
        return [{ x: cx, y: cy }];
    }

    const positions = [];
    if (count === 9) {
        for (let i = 0; i < 8; i++) {
            const angle = -Math.PI / 2 + (2 * Math.PI * i) / 8;
            positions.push({
                x: cx + r * Math.cos(angle),
                y: cy + r * Math.sin(angle),
            });
        }
        positions.push({ x: cx, y: cy });
        return positions;
    }

    const n = count;
    for (let i = 0; i < n; i++) {
        const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
        positions.push({
            x: cx + r * Math.cos(angle),
            y: cy + r * Math.sin(angle),
        });
    }
    return positions;
}

function fallbackRowOrCol(count, rect) {
    const aspect = rect.width / Math.max(1e-6, rect.height);
    const useColumn = count > 1 && aspect < 1;
    return useColumn ? expandBboxCol(count, rect) : expandBboxRow(count, rect);
}

/**
 * @param {object[]} items
 * @param {number} n
 * @param {{ zzVRange?: object, zzHRange?: object }} positionsSpec
 * @param {{ x: number, y: number }[]} basePositions
 */
function applyCellSlotZigZag(items, n, positionsSpec, basePositions) {
    let needV = false;
    let needH = false;
    for (let i = 0; i < n; i++) {
        const s = items[i];
        if (s?.type !== "cell") continue;
        if (s.zz === "v") needV = true;
        else if (s.zz === "h") needH = true;
    }
    const vPair = needV ? sampleRandomZigZagPair(positionsSpec.zzVRange ?? ZIGZAG_COL_RANGE) : null;
    const hPair = needH ? sampleRandomZigZagPair(positionsSpec.zzHRange ?? ZIGZAG_ROW_RANGE) : null;
    let vRank = 0;
    let hRank = 0;
    const out = [];
    for (let i = 0; i < n; i++) {
        const s = items[i];
        let { x, y } = basePositions[i];
        if (s?.type === "cell" && s.zz === "v") {
            x += alternatingZigZagOffset(vPair, vRank);
            vRank += 1;
        } else if (s?.type === "cell" && s.zz === "h") {
            y += alternatingZigZagOffset(hPair, hRank);
            hRank += 1;
        }
        out.push({ x, y });
    }
    return out;
}

function slotToWorld(slot, rect, cellRects, relativeCells) {
    const uInCell = slot.u ?? 0.5;
    const vInCell = slot.v ?? 0.5;
    if (slot.type === "bbox") {
        return {
            x: rect.x + slot.u * rect.width,
            y: rect.y + slot.v * rect.height,
        };
    }
    if (slot.type === "cell") {
        const idx = relativeCells.findIndex(([dc, dr]) => dc === slot.dc && dr === slot.dr);
        if (idx >= 0 && cellRects[idx]) {
            const cr = cellRects[idx];
            return {
                x: cr.x + uInCell * cr.width,
                y: cr.y + vInCell * cr.height,
            };
        }
        return {
            x: rect.x + 0.5 * rect.width,
            y: rect.y + 0.5 * rect.height,
        };
    }
    return { x: rect.x + rect.width * 0.5, y: rect.y + rect.height * 0.5 };
}

function resolveFromPositions(positions, count, rect, cellRects, relativeCells) {
    if (count <= 0) return [];
    if (positions.kind === "slots") {
        const items = positions.items;
        const n = Math.min(count, items.length);
        const base = [];
        for (let i = 0; i < n; i++) {
            base.push(slotToWorld(items[i], rect, cellRects, relativeCells));
        }
        return applyCellSlotZigZag(items, n, positions, base);
    }
    if (positions.kind === "bbox_row") {
        return expandBboxRow(
            count,
            rect,
            positions.padH ?? DEFAULT_PAD_H,
            positions.padV ?? DEFAULT_PAD_V,
            positions.zigZagY ?? null,
        );
    }
    if (positions.kind === "bbox_col") {
        return expandBboxCol(
            count,
            rect,
            positions.padH ?? DEFAULT_PAD_H,
            positions.padV ?? DEFAULT_PAD_V,
            positions.zigZagX ?? null,
        );
    }
    if (positions.kind === "bbox_grid") {
        return expandBboxGrid(
            count,
            rect,
            positions.cols,
            positions.rows,
            positions.padH ?? DEFAULT_PAD_H,
            positions.padV ?? DEFAULT_PAD_V,
        );
    }
    if (positions.kind === "bbox_ring") {
        return expandBboxRing(count, rect, positions.padH ?? DEFAULT_PAD_H, positions.padV ?? DEFAULT_PAD_V);
    }
    return fallbackRowOrCol(count, rect);
}

/**
 * Max zombies for health scaling. Uses catalog when shape is known; otherwise legacy formula.
 * @param {string} shapeId
 * @param {number[][]} relativeCells
 */
export function getZombieLayoutCapacity(shapeId, relativeCells) {
    let id = shapeId;
    if (!id || !BLOCKER_ZOMBIE_LAYOUTS[id]) {
        id = getBlockerShapeIdFromCells(relativeCells);
    }
    const layout = BLOCKER_ZOMBIE_LAYOUTS[id];
    if (layout?.positions) return getMaxZombiesFromPositions(layout.positions);
    return getVisualZombieCapacityFromRelativeCells(relativeCells);
}

/**
 * @param {{ shapeId?: string, relativeCells: number[][], count: number, rect: object, cellRects: object[], }} params
 * @returns {{ x: number, y: number }[]}
 */
export function getZombieWorldPositions({ shapeId, relativeCells, count, rect, cellRects }) {
    let id = shapeId;
    if (!id || !BLOCKER_ZOMBIE_LAYOUTS[id]) {
        id = getBlockerShapeIdFromCells(relativeCells);
    }
    const layout = BLOCKER_ZOMBIE_LAYOUTS[id];
    const raw =
        !layout
            ? fallbackRowOrCol(count, rect)
            : resolveFromPositions(layout.positions, count, rect, cellRects, relativeCells);
    return applyBlockerZombieYOffset(raw);
}
