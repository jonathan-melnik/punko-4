// -------------------------------------------------
// Grid Manager - Handles grid visualization and snapping
// -------------------------------------------------

import { screenUtils } from "../utils/screen-utils.js";
import { gameConfig } from "../config/game-config.js";
import { StartOnIds } from "../config/enums.js";

export class GridManager {
    constructor(scene) {
        this.scene = scene;

        // Grid configuration
        this.gridColumns = 7;
        this.gridRows = 11;
        this.gridYOffset = -36;
        this.gridCellWidth = null; // Calculated from map area
        this.gridCellHeight = null; // Calculated from map area

        // Grid visualization
        this.grid = null;
        this.highlight = null;

        // Initialize grid dimensions
        this.updateGridDimensions();
    }

    /**
     * Update grid cell dimensions based on design space
     */
    updateGridDimensions() {
        // Calculate cell dimensions in design-space coordinates
        this.gridCellWidth = screenUtils.getDesignWidth() / this.gridColumns;
        this.gridCellHeight = this.gridCellWidth;
    }

    /**
     * Update viewport dimensions (called when viewport resizes)
     * @param {number} width - New viewport width
     * @param {number} height - New viewport height
     */
    layout() {
        this.updateGridDimensions();
        // Redraw grid if debug flag is enabled
        if (gameConfig.startOn.id === StartOnIds.grid && this.gridGraphics) {
            this.drawGrid();
        }
    }

    /**
     * Check if a pointer is inside the grid area (design-space bounds).
     * @param {Phaser.Input.Pointer} pointer - The pointer to check
     * @returns {boolean} True if the pointer is within grid bounds
     */
    isPointerInGridArea(pointer) {
        if (!this.gridCellWidth || !this.gridCellHeight) {
            this.updateGridDimensions();
        }
        const pointerX = pointer.worldX ?? pointer.x;
        const pointerY = pointer.worldY ?? pointer.y;
        const minX = 0;
        const maxX = screenUtils.getDesignWidth();
        const minY = this.gridYOffset;
        const maxY = this.gridYOffset + this.gridRows * this.gridCellHeight;
        return pointerX >= minX && pointerX <= maxX && pointerY >= minY && pointerY <= maxY;
    }

    /**
     * Snap a position to the nearest grid cell center
     * @param {number} designX - X coordinate in design space
     * @param {number} designY - Y coordinate in design space
     * @returns {{x: number, y: number, gridX: number, gridY: number}} Snapped position and grid indices
     */
    snapToGrid(designX, designY) {
        if (!this.gridCellWidth || !this.gridCellHeight) {
            this.updateGridDimensions();
        }

        // Clamp coordinates to map area bounds in design space
        const minX = 0;
        const maxX = screenUtils.getDesignWidth();
        const minY = this.gridYOffset;
        const maxY = screenUtils.getDesignHeight() + this.gridYOffset;

        const clampedX = Math.max(minX, Math.min(maxX, designX));
        const clampedY = Math.max(minY, Math.min(maxY, designY));

        // Calculate grid indices
        const gridX = Math.floor(clampedX / this.gridCellWidth);
        const gridY = Math.floor((clampedY - this.gridYOffset) / this.gridCellHeight);

        // Clamp grid indices to valid range
        const clampedGridX = Math.max(0, Math.min(this.gridColumns - 1, gridX));
        const clampedGridY = Math.max(0, Math.min(this.gridRows - 1, gridY));

        // Calculate center position of the grid cell
        const snappedX = clampedGridX * this.gridCellWidth + this.gridCellWidth / 2;
        const snappedY = clampedGridY * this.gridCellHeight + this.gridCellHeight / 2 + this.gridYOffset;

        return {
            x: snappedX,
            y: snappedY,
            gridX: clampedGridX,
            gridY: clampedGridY,
        };
    }

    /**
     * Draw the grid visualization
     */
    drawGrid() {
        // Clear any existing grid
        this.clearGrid();

        // Create graphics object for grid lines
        this.grid = this.scene.shapeManager.addShape({
            depth: 0.5,
        });
        this.grid.lineStyle(1, 0xffffff, 0.3); // Semi-transparent white lines

        // Draw vertical lines (in design coordinates)
        for (let col = 0; col <= this.gridColumns; col++) {
            const designX = col * this.gridCellWidth;
            const startY = this.gridYOffset;
            const endY = screenUtils.getDesignHeight() + this.gridYOffset;

            this.grid.beginPath();
            this.grid.moveTo(designX, startY);
            this.grid.lineTo(designX, endY);
            this.grid.strokePath();
        }

        // Draw horizontal lines (in design coordinates)
        for (let row = 0; row <= this.gridRows; row++) {
            const designY = row * this.gridCellHeight + this.gridYOffset;
            const startX = 0;
            const endX = screenUtils.getDesignWidth();

            this.grid.beginPath();
            this.grid.moveTo(startX, designY);
            this.grid.lineTo(endX, designY);
            this.grid.strokePath();
        }
    }

    /**
     * Clear the grid visualization
     */
    clearGrid() {
        if (this.grid) {
            this.grid.destroy();
            this.grid = null;
        }
        this.clearHighlight();
    }

    /**
     * Highlight a column in green
     * @param {number} columnIndex - The column index to highlight (0-based)
     */
    highlightColumn(columnIndex) {
        this.clearHighlight();

        // Clamp column index to valid range
        const clampedColumnIndex = Math.max(0, Math.min(this.gridColumns - 1, columnIndex));

        // Calculate column bounds in design coordinates
        const columnStartX = clampedColumnIndex * this.gridCellWidth;
        const columnEndX = (clampedColumnIndex + 1) * this.gridCellWidth;
        const columnTopY = this.gridYOffset;
        const columnBottomY = this.gridYOffset + this.gridRows * this.gridCellHeight;

        // Create graphics object for column highlight
        this.highlight = this.scene.shapeManager.addShape({
            depth: 0.6,
        });
        this.highlight.fillStyle(0x00ff00, 0.35); // Green with semi-transparency

        // Draw filled rectangle covering the entire column
        const width = columnEndX - columnStartX;
        const height = columnBottomY - columnTopY;
        this.highlight.fillRect(columnStartX, columnTopY, width, height);
    }

    /**
     * Highlight a circular area on the grid
     * @param {number} centerX - Center X position in design space
     * @param {number} centerY - Center Y position in design space
     * @param {number} radius - Radius in design space
     */
    highlightCircle(centerX, centerY, radius) {
        this.clearHighlight();

        // Ensure grid dimensions are calculated
        if (!this.gridCellWidth || !this.gridCellHeight) {
            this.updateGridDimensions();
        }

        // Snap the center position to the grid before applying the gradient
        const snapped = this.snapToGrid(centerX, centerY);
        const snappedCenterX = snapped.x;
        const snappedCenterY = snapped.y;

        // Create graphics object for circle highlight
        this.highlight = this.scene.shapeManager.addShape({
            depth: 0.6,
        });

        // Base opacity (same as fireball)
        const baseOpacity = 0.7;

        // Iterate through all grid cells
        for (let row = 0; row < this.gridRows; row++) {
            for (let col = 0; col < this.gridColumns; col++) {
                // Calculate cell center in design space
                const cellCenterX = col * this.gridCellWidth + this.gridCellWidth / 2;
                const cellCenterY = row * this.gridCellHeight + this.gridCellHeight / 2 + this.gridYOffset;

                // Calculate distance from cell center to highlight center (using snapped position)
                const dx = cellCenterX - snappedCenterX;
                const dy = cellCenterY - snappedCenterY;
                const distance = Math.sqrt(dx * dx + dy * dy);

                // If cell is within radius, highlight it
                if (distance <= radius) {
                    // Calculate opacity based on distance (diminishes from center to edge)
                    const opacity = baseOpacity * (1 - distance / radius);

                    // Calculate cell bounds in design coordinates
                    const cellStartX = col * this.gridCellWidth;
                    const cellEndX = (col + 1) * this.gridCellWidth;
                    const cellStartY = row * this.gridCellHeight + this.gridYOffset;
                    const cellEndY = (row + 1) * this.gridCellHeight + this.gridYOffset;

                    // Draw filled rectangle for this cell
                    this.highlight.fillStyle(0x00ff00, opacity); // Green with distance-based opacity
                    const width = cellEndX - cellStartX;
                    const height = cellEndY - cellStartY;
                    this.highlight.fillRect(cellStartX, cellStartY, width, height);
                }
            }
        }
    }

    /**
     * Highlight a rectangular area on the grid centered at the cell containing (x, y).
     * @param {number} x - X position in design space (used to find center cell)
     * @param {number} y - Y position in design space (used to find center cell)
     * @param {number} left - Number of cells to the left of center
     * @param {number} right - Number of cells to the right of center
     * @param {number} top - Number of cells above center
     * @param {number} bottom - Number of cells below center
     */
    highlightArea(x, y, left, right, top, bottom) {
        this.clearHighlight();

        if (!this.gridCellWidth || !this.gridCellHeight) {
            this.updateGridDimensions();
        }

        const snapped = this.snapToGrid(x, y);
        const centerCol = snapped.gridX;
        const centerRow = snapped.gridY;

        const startCol = Math.max(0, centerCol - left);
        const endCol = Math.min(this.gridColumns - 1, centerCol + right);
        const startRow = Math.max(0, centerRow - top);
        const endRow = Math.min(this.gridRows - 1, centerRow + bottom);

        this.highlight = this.scene.shapeManager.addShape({
            depth: 0.6,
        });
        this.highlight.fillStyle(0x00ff00, 0.35);

        for (let row = startRow; row <= endRow; row++) {
            for (let col = startCol; col <= endCol; col++) {
                const cellStartX = col * this.gridCellWidth;
                const cellStartY = row * this.gridCellHeight + this.gridYOffset;
                this.highlight.fillRect(cellStartX, cellStartY, this.gridCellWidth, this.gridCellHeight);
            }
        }
    }

    /**
     * Clear the current highlight
     */
    clearHighlight() {
        if (this.highlight) {
            this.highlight.destroy();
            this.highlight = null;
        }
    }
}
