// -------------------------------------------------
// PatternImages - Manages pattern images for results screens
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";

class PatternImages {
    constructor(scene, depth) {
        this.scene = scene;
        this.depth = depth;
        this.images = [];
        this._visible = false;
        this._alpha = 0;
    }

    /**
     * Create pattern overlay with 12 rows of gradient-punko-face images
     * Uses dynamic column spacing based on viewport width
     */
    create() {
        this.layout();
    }

    /**
     * Redraw the pattern by recreating all images
     */
    layout() {
        // Destroy all existing images and remove from image manager
        this.images.forEach(img => {
            this.scene.imageManager.destroyImage(img);
        });
        this.images = [];

        // Work in design space — the UI camera zoom handles scaling
        const vpLeft = screenUtils.getViewportLeftInDesign();
        const vpTop = screenUtils.getViewportTopInDesign();
        const vpWidth = screenUtils.getViewportRightInDesign() - vpLeft;
        const vpHeight = screenUtils.getViewportBottomInDesign() - vpTop;

        const widthMultiplier = 2;
        const heightMultiplier = 2;
        const width = vpWidth * widthMultiplier;
        const height = vpHeight * heightMultiplier;
        const cellSize = 112; // design units
        const numCols = Math.floor(width / cellSize);
        const numRows = Math.floor(height / cellSize);

        // Calculate row spacing (divide height into numRows + 1 sections for even spacing)
        const rowSpacing = height / (numRows + 1);
        const startY = -rowSpacing / 2;

        // Create each row
        for (let row = 0; row < numRows; row++) {
            const rowY = startY + row * rowSpacing;

            // Calculate starting X position with alternating row offset
            const startX = -vpWidth / 2 + cellSize + ((row % 2) * cellSize) / 2;
            // Create images in this row
            for (let col = 0; col < numCols; col++) {
                const imageX = startX + col * cellSize;

                const patternImage = this.scene.imageManager.addImageWithConfig({
                    assetKey: "ui/gradient-punko-face",
                    x: imageX,
                    y: rowY,
                    origin: { x: 0.5, y: 0.5 },
                    depth: this.depth + 0.5,
                    scale: 0.8,
                    alpha: this._alpha,
                    isUI: true,
                });

                if (!patternImage) {
                    console.warn("PatternImages: Failed to load ui/gradient-punko-face asset");
                    continue;
                }

                patternImage.setVisible(this._visible);
                this.images.push(patternImage);
            }
        }
    }

    /**
     * Get all pattern images
     * @returns {Array} Array of image objects
     */
    getImages() {
        return this.images;
    }

    set visible(value) {
        this._visible = value;
        this.images.forEach(img => {
            img.setVisible(this._visible);
        });
    }

    set alpha(value) {
        this._alpha = value;
        this.images.forEach(img => {
            img.setAlpha(this._alpha);
        });
    }

    get visible() {
        return this._visible;
    }

    get alpha() {
        return this._alpha;
    }
}

export default PatternImages;
