import { screenUtils } from "../../utils/screen-utils.js";
import { MapGrid } from "./MapGrid.js";
import { BlockerEntity } from "./BlockerEntity.js";

const GRID_COLUMNS = 7;
const GRID_ROWS = 11;
const CELL_HEALTH_MIN = 1;
const CELL_HEALTH_MAX = 3;

const DEFAULT_BLOCKER_GRID_DEFS = [
    { col: 1, row: 4, colSpan: 2, rowSpan: 1 },
    { col: 4, row: 2, colSpan: 2, rowSpan: 1 },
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
            const rect = this.grid.getRectFromCells(gridDef);
            const cellHealth = this.createRandomCellHealth(gridDef.colSpan, gridDef.rowSpan);
            return new BlockerEntity(this.scene, {
                rect,
                grid: gridDef,
                cellHealth,
                index,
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

    createRandomCellHealth(colSpan = 1, rowSpan = 1) {
        const totalCells = Math.max(1, colSpan * rowSpan);
        const values = [];
        for (let i = 0; i < totalCells; i++) {
            values.push(CELL_HEALTH_MIN + Math.floor(Math.random() * (CELL_HEALTH_MAX - CELL_HEALTH_MIN + 1)));
        }
        return values;
    }
}
