// -------------------------------------------------
// Tower Editor - Handles grid-based tower placement
// -------------------------------------------------
import TowerFactory from "./TowerFactory.js";
import { Tower } from "./Tower.js";

export class TowerEditor {
    constructor(scene) {
        this.scene = scene;

        // Tower preview
        this.towerPreview = null;
    }

    /**
     * Check if a grid cell is occupied by a tower
     * @param {number} gridX - Grid column index
     * @param {number} gridY - Grid row index
     * @returns {boolean} True if the cell is occupied
     */
    isGridCellOccupied(gridX, gridY) {
        for (const tower of this.scene.towersManager.getTowers()) {
            if (!tower.isActive) {
                continue;
            }
            const towerGridPos = this.scene.gridManager.snapToGrid(tower.x, tower.y);
            if (towerGridPos.gridX === gridX && towerGridPos.gridY === gridY) {
                return true;
            }
        }
        return false;
    }

    /**
     * Create a preview tower at the specified position
     * @param {number} designX - X coordinate in design space
     * @param {number} designY - Y coordinate in design space
     */
    createTowerPreview() {
        // Destroy existing preview if any
        this.destroyTowerPreview();

        // Create preview tower
        this.towerPreview = TowerFactory.create(this.scene, this.scene.playerHand.selectedCardId);
        this.towerPreview.setAsPreview();
    }

    /**
     * Handle pointer move event
     * @param {Phaser.Input.Pointer} pointer - Pointer object
     * @returns {boolean} True if event was handled
     */
    handlePointerMove(pointer) {
        // pointer.worldX/worldY are in design coordinates
        const x = pointer.worldX ?? pointer.x;
        const y = pointer.worldY ?? pointer.y;

        // Snap to grid
        const snapped = this.scene.gridManager.snapToGrid(x, y);

        // Create preview if it doesn't exist (e.g., when entering from hold)
        if (!this.towerPreview) {
            this.createTowerPreview();
        }
        this.towerPreview.setPosition(snapped.x, snapped.y);
        this.towerPreview.setVisible(this.scene.gridManager.isPointerInGridArea(pointer));
    }

    /**
     * Handle pointer up event
     * @param {Phaser.Input.Pointer} pointer - Pointer object
     * @returns {boolean} True if event was handled and tower was placed
     */
    handlePointerUp(pointer) {
        this.destroyTowerPreview();
    }

    /**
     * Destroy the preview tower
     */
    destroyTowerPreview() {
        if (this.towerPreview) {
            this.towerPreview.destroy();
            this.towerPreview = null;
        }
    }
}
