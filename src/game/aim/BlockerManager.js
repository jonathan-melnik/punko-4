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

/**
 * Blocker placement on the aim grid (`col`/`row` = anchor cell, 0-based).
 * Each def: `{ col, row, cells, health, prize? }` where `cells` is from the shape catalog (`getBlockerCatalogCells`).
 * `prize` can be: `"boosters" | "jack" | "razor"`.
 * Optional `shapeId` (`BlockerShapeId`) if you need to override fingerprinting (rare).
 */
const DEFAULT_BLOCKER_GRID_DEFS = [
    // { col: 2, row: 9, cells: getBlockerCatalogCells(BlockerShapeId.ROW_2), health: 10, prize: "razor" },
    { col: 5, row: 3, cells: getBlockerCatalogCells(BlockerShapeId.COL_2), health: 2 },
    { col: 1, row: 3, cells: getBlockerCatalogCells(BlockerShapeId.EL_3x2), health: 3 },
    { col: 1, row: 1, cells: getBlockerCatalogCells(BlockerShapeId.SQUARE_2x2), health: 4 },
    // Deferred spawns: negative rows are created once accumulated downward scroll reaches them.
    { col: 4, row: -1, cells: getBlockerCatalogCells(BlockerShapeId.ROW_3), health: 5 },
    { col: 0, row: -2, cells: getBlockerCatalogCells(BlockerShapeId.L_4_R0), health: 8 },
    { col: 5, row: -3, cells: getBlockerCatalogCells(BlockerShapeId.CORNER_R2), health: 10 },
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
        this.freezeVisualsUntilMovement = true;
        this.isExternallyPaused = false;
    }

    initialize() {
        this.blockers = [];
        this.pendingSpawnEntries = this.blockerGridDefs.map((gridDef, order) => {
            const health = Number(gridDef.health);
            if (!Number.isFinite(health) || health <= 0) {
                throw new Error(
                    `Blocker grid def at index ${order} is missing valid "health" (> 0). Received: ${gridDef.health}`,
                );
            }
            const { anchorCol, anchorRow, relativeCells } = expandBlockerCells(gridDef);
            return {
                anchorCol,
                anchorRow,
                relativeCells,
                health: Math.floor(health),
                shapeId: gridDef.shapeId,
                prize: gridDef.prize,
                order,
            };
        });
        this.scrollOffsetY = 0;
        this.freezeVisualsUntilMovement = true;
        this.isExternallyPaused = false;
        this.spawnReadyBlockers();
        this.applyVisualPauseState();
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
            if (blocker.isPrize) continue;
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
        this.consumePrizeBlockersAtBase(baseY);
        if (dy > 0) {
            if (this.freezeVisualsUntilMovement) {
                this.freezeVisualsUntilMovement = false;
                this.applyVisualPauseState();
            }
            this.scrollOffsetY += dy;
            this.spawnReadyBlockers();
        }
        return { reachedBase };
    }

    consumePrizeBlockersAtBase(baseY) {
        if (!Number.isFinite(baseY)) return;
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0 || !blocker.isPrize) continue;
            if (blocker.getBottomY() >= baseY) {
                blocker.destroy();
            }
        }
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

    applyBlockerHit(blockerIndex, hitPoint, damage = 1) {
        const blocker = this.blockers[blockerIndex];
        if (!blocker) return { destroyed: false, damaged: false };
        return blocker.applyHit(hitPoint, damage);
    }

    getBlockerCenter(blockerIndex) {
        const blocker = this.blockers[blockerIndex];
        if (!blocker || blocker.destroyed || blocker.health <= 0 || !blocker.rect) {
            return null;
        }
        return {
            x: blocker.rect.x + blocker.rect.width / 2,
            y: blocker.rect.y + blocker.rect.height / 2,
        };
    }

    getRandomActiveBlockerTarget() {
        const candidates = [];
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0 || !blocker.rect) {
                continue;
            }
            candidates.push({
                blockerIndex: blocker.index,
                x: blocker.rect.x + blocker.rect.width / 2,
                y: blocker.rect.y + blocker.rect.height / 2,
            });
        }
        if (candidates.length === 0) {
            return null;
        }
        const randomIndex = Math.floor(Math.random() * candidates.length);
        return candidates[randomIndex] ?? null;
    }

    destroy() {
        for (const blocker of this.blockers) {
            blocker?.destroy?.();
        }
        this.blockers = [];
        this.pendingSpawnEntries = [];
        this.scrollOffsetY = 0;
        this.freezeVisualsUntilMovement = true;
        this.isExternallyPaused = false;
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
        const boundarySegments = this.buildBoundarySegments(absoluteCells, cellRects);
        const blocker = new BlockerEntity(this.scene, {
            rect,
            cellRects,
            relativeCells: entry.relativeCells,
            health: entry.health,
            boundarySegments,
            index: this.blockers.length,
            shapeId: entry.shapeId,
            prize: entry.prize,
        });
        if (this.scrollOffsetY > 0) {
            blocker.translateBy(this.scrollOffsetY);
        }
        if (this.shouldPauseVisuals()) {
            blocker.pauseSpineAnimations?.();
        } else {
            blocker.resumeSpineAnimations?.();
        }
        return blocker;
    }

    shouldPauseVisuals() {
        return this.freezeVisualsUntilMovement || this.isExternallyPaused;
    }

    applyVisualPauseState() {
        const shouldPause = this.shouldPauseVisuals();
        for (const blocker of this.blockers) {
            if (shouldPause) {
                blocker?.pauseSpineAnimations?.();
            } else {
                blocker?.resumeSpineAnimations?.();
            }
        }
    }

    pauseSpineAnimations() {
        this.isExternallyPaused = true;
        this.applyVisualPauseState();
    }

    resumeSpineAnimations() {
        this.isExternallyPaused = false;
        this.applyVisualPauseState();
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
