// -------------------------------------------------
// BottomContainer - Bottom UI container with border
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { gameConfig } from "../../config/game-config.js";

export class BottomContainer {
    constructor(scene, baseDepth = 14) {
        this.scene = scene;
        this.baseDepth = baseDepth;
        this.bottomRectangle = null;
        this.bottomRectangleTopLine2 = null;

        this.originalColor1 = 0x29364c;
        this.originalColor2 = 0x303030;
        this.centerY = null; // Store centerY for layout calculations
        this.flashTimer1 = null;
        this.flashTimer2 = null;
    }

    create(centerX, centerY) {
        this.centerY = centerY;

        const viewportWidth = this.scene.viewportWidth;
        const viewportHeight = this.scene.viewportHeight;

        // Main bottom panel: 1x1 white pixel scaled to full width/height, tinted
        const topY = screenUtils.getDesignHeight() - 160 + gameConfig.baseAreaOffsetY;
        const rectWidth = screenUtils.screenToDesignValue(viewportWidth * 1.1);
        const rectangleHeight = screenUtils.screenToDesignY(viewportHeight * 1.1) - topY;
        this.bottomRectangle = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: screenUtils.getDesignCenterX(),
            y: topY,
            origin: { x: 0.5, y: 0 },
            depth: this.baseDepth,
            tint: this.originalColor1,
        });
        this.bottomRectangle.setDisplaySize(rectWidth, rectangleHeight);

        // Top line: same 1x1 white pixel, thin strip
        const lineWidth = screenUtils.screenToDesignValue(viewportWidth * 1.1);
        this.bottomRectangleTopLine2 = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: screenUtils.getDesignCenterX(),
            y: topY,
            origin: { x: 0.5, y: 0 },
            depth: this.baseDepth,
            tint: this.originalColor2,
        });
        this.bottomRectangleTopLine2.setDisplaySize(lineWidth, 2);
    }

    layout() {
        if (!this.bottomRectangle || !this.bottomRectangleTopLine2 || this.centerY === null) {
            return;
        }

        const minHeight = 160;
        const topY = screenUtils.getDesignHeight() - minHeight + gameConfig.baseAreaOffsetY;

        // we make it a bit bigger so the rumble doens't show the edges
        const rectangleHeight = screenUtils.screenToDesignY(screenUtils.viewportHeight * 1.1) - topY;

        this.bottomRectangle.setPosition(screenUtils.getDesignCenterX(), topY);
        this.bottomRectangle.setDisplaySize(screenUtils.screenToDesignValue(screenUtils.viewportWidth * 1.1), rectangleHeight);

        this.bottomRectangleTopLine2.setPosition(screenUtils.getDesignCenterX(), topY);
        this.bottomRectangleTopLine2.setDisplaySize(screenUtils.screenToDesignValue(screenUtils.viewportWidth * 1.1), 2);
    }

    flashRed() {
        if (!this.bottomRectangle || !this.bottomRectangleTopLine2 || !this.scene) {
            return;
        }

        if (this.flashTimer1) {
            this.scene.time.removeEvent(this.flashTimer1);
        }
        if (this.flashTimer2) {
            this.scene.time.removeEvent(this.flashTimer2);
        }

        this.bottomRectangle.setTint(0x800000);
        this.bottomRectangleTopLine2.setTint(0x800000);

        this.flashTimer1 = this.scene.time.delayedCall(100, () => {
            if (this.bottomRectangle) {
                this.bottomRectangle.setTint(this.originalColor1);
                this.flashTimer1 = null;
            }
        });

        this.flashTimer2 = this.scene.time.delayedCall(100, () => {
            if (this.bottomRectangleTopLine2) {
                this.bottomRectangleTopLine2.setTint(this.originalColor2);
                this.flashTimer2 = null;
            }
        });
    }
}
