// -------------------------------------------------
// Logo - Logo UI element
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";

export class Logo {
    constructor(scene) {
        this.scene = scene;
        this.logoImage = null;
    }

    create() {
        // Create logo image in screen space
        this.logoImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/logo",
            x: this.x,
            y: this.y,
            origin: { x: 0.5, y: 0.5 },
            depth: 101,
            scale: 0.3,
            isUI: true,
        });
    }

    /**
     * Update the logo position when viewport changes
     * X position is calculated from viewport width, Y position uses design-space conversion
     * @param {number} width - New viewport width
     * @param {number} height - New viewport height
     */
    layout() {
        if (!this.logoImage) {
            return;
        }
        const leftEdge = screenUtils.screenToDesignX(0);
        this.logoImage.setPosition(leftEdge + 60, 72);
    }
}
