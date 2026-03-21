import { screenUtils } from "../../utils/screen-utils.js";

export class MapGrid {
    constructor({ columns, rows, topY, getBottomY, leftX = 0 }) {
        this.columns = columns;
        this.rows = rows;
        this.topY = topY;
        this.getBottomY = getBottomY;
        this.leftX = leftX;
    }

    getMetrics() {
        const gridLeft = this.leftX;
        const gridTop = this.topY;
        const gridWidth = screenUtils.getDesignWidth();
        const bottomY = typeof this.getBottomY === "function" ? this.getBottomY() : this.topY;
        const gridHeight = Math.max(1, bottomY - this.topY);
        return {
            gridLeft,
            gridTop,
            gridWidth,
            gridHeight,
            columns: this.columns,
            rows: this.rows,
            cellWidth: gridWidth / this.columns,
            cellHeight: gridHeight / this.rows,
        };
    }

    getRectFromCells({ col = 0, row = 0, colSpan = 1, rowSpan = 1 } = {}) {
        const metrics = this.getMetrics();
        const safeCol = Math.max(0, Math.min(metrics.columns - 1, col));
        const safeRow = Math.max(0, Math.min(metrics.rows - 1, row));
        const safeColSpan = Math.max(1, Math.min(metrics.columns - safeCol, colSpan));
        const safeRowSpan = Math.max(1, Math.min(metrics.rows - safeRow, rowSpan));
        return {
            x: metrics.gridLeft + safeCol * metrics.cellWidth,
            y: metrics.gridTop + safeRow * metrics.cellHeight,
            width: metrics.cellWidth * safeColSpan,
            height: metrics.cellHeight * safeRowSpan,
        };
    }
}
