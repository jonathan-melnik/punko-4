import { screenUtils } from "../../utils/screen-utils.js";
import { MapGrid } from "./MapGrid.js";
import { BlockerEntity } from "./BlockerEntity.js";
import { BLOCK_SHAPE_L } from "./blocker-shape-catalog.js";
import {
    expandBlockerCells,
    toAbsoluteOccupiedCells,
    unionBoundingRect,
    getOccupiedCellsBoundarySegments,
} from "./blocker-shapes.js";

const GRID_COLUMNS = 7;
const GRID_ROWS = 11;
const CELL_HEALTH_MIN = 1;
const CELL_HEALTH_MAX = 3;

/**
 * Blocker placement on the aim grid (`col`/`row` = anchor cell, 0-based).
 * Legacy rectangle: `{ col, row, colSpan, rowSpan }`.
 * Tetris-style footprint: `{ col, row, cells: [[dc,dr], ...] }` — deltas from anchor (see `blocker-shapes.js`).
 * Optional `shapeId` from `blocker-shape-catalog.js` (`BlockerShapeId`) overrides fingerprinting for layouts.
 */
const DEFAULT_BLOCKER_GRID_DEFS = [
    { col: 2, row: 6, colSpan: 1, rowSpan: 1 },
    { col: 4, row: 3, colSpan: 1, rowSpan: 2 },
    { col: 1, row: 4, cells: BLOCK_SHAPE_L },
];

export class BlockerManager {
    constructor(scene, { topY, getBaseY, blockerGridDefs = DEFAULT_BLOCKER_GRID_DEFS } = {}) {
        this.scene = scene;
        this.grid = new MapGrid({
            columns: GRID_COLUMNS,
            rows: GRID_ROWS,
            topY,
            getBottomY: getBaseY,
        });
        this.blockerGridDefs = blockerGridDefs;
        this.blockers = [];
    }

    initialize() {
        this.blockers = this.blockerGridDefs.map((gridDef, index) => {
            const { anchorCol, anchorRow, relativeCells } = expandBlockerCells(gridDef);
            const absoluteCells = toAbsoluteOccupiedCells(anchorCol, anchorRow, relativeCells);
            const cellRects = absoluteCells.map(({ col, row }) =>
                this.grid.getRectFromCells({ col, row, colSpan: 1, rowSpan: 1 }),
            );
            const rect = unionBoundingRect(cellRects);
            const cellHealth = this.createRandomCellHealth(relativeCells.length);
            const boundarySegments = getOccupiedCellsBoundarySegments(this.grid, absoluteCells);
            return new BlockerEntity(this.scene, {
                rect,
                cellRects,
                relativeCells,
                cellHealth,
                boundarySegments,
                index,
                shapeId: gridDef.shapeId,
            });
        });
    }

    getCollisionSegments() {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();
        const metrics = this.grid.getMetrics();
        const segments = [
            { start: { x: 0, y: metrics.gridTop }, end: { x: width, y: metrics.gridTop }, type: "top" },
            { start: { x: 0, y: metrics.gridTop }, end: { x: 0, y: height }, type: "left" },
            { start: { x: width, y: metrics.gridTop }, end: { x: width, y: height }, type: "right" },
        ];

        for (const blocker of this.blockers) {
            segments.push(...blocker.getCollisionSegments());
        }

        return segments;
    }

    applyBlockerHit(blockerIndex, hitPoint) {
        const blocker = this.blockers[blockerIndex];
        if (!blocker) return { destroyed: false, damaged: false };
        return blocker.applyHit(hitPoint);
    }

    destroy() {
        for (const blocker of this.blockers) {
            blocker?.destroy?.();
        }
        this.blockers = [];
    }

    createRandomCellHealth(cellCount = 1) {
        const totalCells = Math.max(1, cellCount);
        const values = [];
        for (let i = 0; i < totalCells; i++) {
            values.push(CELL_HEALTH_MIN + Math.floor(Math.random() * (CELL_HEALTH_MAX - CELL_HEALTH_MIN + 1)));
        }
        return values;
    }
}
