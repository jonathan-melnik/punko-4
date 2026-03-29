import { screenUtils } from "../../utils/screen-utils.js";
import { gameConfig } from "../../config/game-config.js";
import { MapGrid } from "./MapGrid.js";
import { BlockerEntity } from "./BlockerEntity.js";
import { BlockerShapeId, getBlockerCatalogCells } from "./blocker-shape-catalog.js";
import {
    expandBlockerCells,
    toAbsoluteOccupiedCells,
    unionBoundingRect,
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
    // { col: 2, row: 6, cells: getBlockerCatalogCells(BlockerShapeId.CELL_1x1) },
    // { col: 5, row: 3, cells: getBlockerCatalogCells(BlockerShapeId.COL_2) },
    // { col: 1, row: 3, cells: getBlockerCatalogCells(BlockerShapeId.EL_3x2) },
    // { col: 1, row: 1, cells: getBlockerCatalogCells(BlockerShapeId.SQUARE_2x2) },
    // Deferred spawns: negative rows are created once accumulated downward scroll reaches them.
    // { col: 4, row: -1, cells: getBlockerCatalogCells(BlockerShapeId.ROW_3) },
    { col: 0, row: -2, cells: getBlockerCatalogCells(BlockerShapeId.L_4_R0) },
    // { col: 5, row: -3, cells: getBlockerCatalogCells(BlockerShapeId.CORNER_R2) },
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
        this.pendingSpawnEntries = [];
        this.scrollOffsetY = 0;
    }

    initialize() {
        this.blockers = [];
        this.pendingSpawnEntries = this.blockerGridDefs.map((gridDef, order) => {
            const { anchorCol, anchorRow, relativeCells } = expandBlockerCells(gridDef);
            return {
                anchorCol,
                anchorRow,
                relativeCells,
                shapeId: gridDef.shapeId,
                order,
            };
        });
        this.scrollOffsetY = 0;
        this.spawnReadyBlockers();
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
        if (dy > 0) {
            this.scrollOffsetY += dy;
            this.spawnReadyBlockers();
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
        this.pendingSpawnEntries = [];
        this.scrollOffsetY = 0;
    }

    createRandomCellHealth(cellCount = 1) {
        const totalCells = Math.max(1, cellCount);
        const values = [];
        for (let i = 0; i < totalCells; i++) {
            values.push(CELL_HEALTH_MIN + Math.floor(Math.random() * (CELL_HEALTH_MAX - CELL_HEALTH_MIN + 1)));
        }
        return values;
    }

    spawnReadyBlockers() {
        if (!this.pendingSpawnEntries.length) return;
        const cellHeight = this.grid.getMetrics().cellHeight;
        const remaining = [];
        for (const entry of this.pendingSpawnEntries) {
            // Spawn when any occupied cell reaches grid row 0 (enters the map).
            const maxRelativeRow = entry.relativeCells.reduce((maxRow, [, dr]) => Math.max(maxRow, Number(dr) || 0), 0);
            const firstVisibleRow = entry.anchorRow + maxRelativeRow;
            const spawnAtScrollY = Math.max(0, -firstVisibleRow * cellHeight);
            const shouldSpawn = this.scrollOffsetY + 1e-6 >= spawnAtScrollY;
            if (shouldSpawn) {
                const blocker = this.createBlockerFromEntry(entry);
                this.blockers.push(blocker);
            } else {
                remaining.push(entry);
            }
        }
        this.pendingSpawnEntries = remaining;
    }

    createBlockerFromEntry(entry) {
        const absoluteCells = toAbsoluteOccupiedCells(entry.anchorCol, entry.anchorRow, entry.relativeCells);
        const cellRects = absoluteCells.map(({ col, row }) => this.getCellRectFromGridCoords(col, row));
        const rect = unionBoundingRect(cellRects);
        const cellHealth = this.createRandomCellHealth(entry.relativeCells.length);
        const boundarySegments = this.buildBoundarySegments(absoluteCells, cellRects);
        const blocker = new BlockerEntity(this.scene, {
            rect,
            cellRects,
            relativeCells: entry.relativeCells,
            cellHealth,
            boundarySegments,
            index: this.blockers.length,
            shapeId: entry.shapeId,
        });
        if (this.scrollOffsetY > 0) {
            blocker.translateBy(this.scrollOffsetY);
        }
        return blocker;
    }

    getCellRectFromGridCoords(col, row) {
        const metrics = this.grid.getMetrics();
        return {
            x: metrics.gridLeft + col * metrics.cellWidth,
            y: metrics.gridTop + row * metrics.cellHeight,
            width: metrics.cellWidth,
            height: metrics.cellHeight,
        };
    }

    buildBoundarySegments(absoluteCells, cellRects) {
        const toKey = (col, row) => `${col},${row}`;
        const occupied = new Set(absoluteCells.map(({ col, row }) => toKey(col, row)));
        const rectByKey = new Map();
        for (let i = 0; i < absoluteCells.length; i++) {
            const { col, row } = absoluteCells[i];
            rectByKey.set(toKey(col, row), cellRects[i]);
        }
        const segments = [];
        for (const { col, row } of absoluteCells) {
            const rect = rectByKey.get(toKey(col, row));
            const left = rect.x;
            const right = rect.x + rect.width;
            const top = rect.y;
            const bottom = rect.y + rect.height;
            if (!occupied.has(toKey(col - 1, row))) {
                segments.push({ start: { x: left, y: top }, end: { x: left, y: bottom } });
            }
            if (!occupied.has(toKey(col + 1, row))) {
                segments.push({ start: { x: right, y: top }, end: { x: right, y: bottom } });
            }
            if (!occupied.has(toKey(col, row - 1))) {
                segments.push({ start: { x: left, y: top }, end: { x: right, y: top } });
            }
            if (!occupied.has(toKey(col, row + 1))) {
                segments.push({ start: { x: left, y: bottom }, end: { x: right, y: bottom } });
            }
        }
        return segments;
    }
}
