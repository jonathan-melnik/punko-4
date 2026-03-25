import { screenUtils } from "../../utils/screen-utils.js";
import { gameConfig } from "../../config/game-config.js";
import { MapGrid } from "./MapGrid.js";
import { BlockerEntity } from "./BlockerEntity.js";
import { BlockerShapeId, getBlockerCatalogCells } from "./blocker-shape-catalog.js";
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
 * Each def: `{ col, row, cells }` where `cells` is from the shape catalog (`getBlockerCatalogCells`).
 * Optional `shapeId` (`BlockerShapeId`) if you need to override fingerprinting (rare).
 */
const DEFAULT_BLOCKER_GRID_DEFS = [
    { col: 2, row: 6, cells: getBlockerCatalogCells(BlockerShapeId.CELL_1x1) },
    { col: 4, row: 3, cells: getBlockerCatalogCells(BlockerShapeId.COL_2) },
    { col: 1, row: 4, cells: getBlockerCatalogCells(BlockerShapeId.EL_3x2) },
    { col: 1, row: 2, cells: getBlockerCatalogCells(BlockerShapeId.SQUARE_2x2) },
];

export class BlockerManager {
    constructor(scene, { topY, getBaseY, blockerGridDefs = DEFAULT_BLOCKER_GRID_DEFS } = {}) {
        this.scene = scene;
        this.getBaseY = getBaseY;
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

    update(deltaMs) {
        const movementConfig = gameConfig.blockersMoveDown;
        if (!movementConfig?.enabled) return { reachedBase: false };
        const speedPxPerSec = Number(movementConfig.speedPxPerSec);
        if (!Number.isFinite(speedPxPerSec) || speedPxPerSec <= 0) return { reachedBase: false };
        const dtSec = Math.max(0, deltaMs / 1000);
        let dy = speedPxPerSec * dtSec;
        if (dy <= 0) return { reachedBase: false };
        const baseY = typeof this.getBaseY === "function" ? this.getBaseY() : Number.POSITIVE_INFINITY;
        let reachedBase = false;
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0) continue;
            const remainingToBase = baseY - blocker.getBottomY();
            if (remainingToBase <= 0) {
                reachedBase = true;
                dy = 0;
                break;
            }
            if (remainingToBase < dy) {
                reachedBase = true;
                dy = remainingToBase;
            }
        }
        for (const blocker of this.blockers) {
            blocker?.translateBy?.(dy);
        }
        return { reachedBase };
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
