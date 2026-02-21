// -------------------------------------------------
// TopContainer - Top UI container with border
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";

export class TopContainer {
    constructor(scene, baseDepth = 10) {
        this.scene = scene;
        this.baseDepth = baseDepth;
        this.topRectangle = null;
        this.topRectangleBottomBorder = null;
        this.topContainerBottomPart = null;
        this.height = 33;
        this.centerY = null; // Store centerY for layout calculations
    }

    create() {
        const viewportTop = screenUtils.getViewportTopInDesign();
        const viewportLeft = screenUtils.getViewportLeftInDesign();
        const viewportRight = screenUtils.getViewportRightInDesign();
        const viewportWidth = viewportRight - viewportLeft;
        const centerX = screenUtils.getDesignCenterX();

        // Bottom border: same 1x1 pixel, thin strip
        this.topRectangleBottomBorder = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: centerX,
            y: this.height,
            origin: { x: 0.5, y: 0 },
            depth: this.baseDepth,
            tint: 0xff000000,
            isUI: true,
        });
        this.topRectangleBottomBorder.setDisplaySize(viewportWidth, 2);

        this.topContainerBottomPart = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/top_container_bottom_part",
            x: screenUtils.getDesignCenterX(),
            y: this.height,
            origin: { x: 0.5, y: 0.5 },
            depth: this.baseDepth,
            scale: 0.39 * 2, // 0.312 * 1.333... (texture was scaled to 75% in atlas)
            isUI: true,
        });

        // Main top panel: 1x1 white pixel scaled and tinted
        this.topRectangle = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: centerX,
            y: viewportTop,
            origin: { x: 0.5, y: 0 },
            depth: this.baseDepth,
            tint: 0x29364c,
            isUI: true,
        });
        this.topRectangle.setDisplaySize(viewportWidth, this.height - viewportTop);
    }

    /**
     * Update the top container size and position when viewport changes
     * @param {number} width - New viewport width
     * @param {number} height - New viewport height
     */
    layout() {
        const viewportTop = screenUtils.getViewportTopInDesign();
        const viewportLeft = screenUtils.getViewportLeftInDesign();
        const viewportRight = screenUtils.getViewportRightInDesign();
        const viewportWidth = viewportRight - viewportLeft;
        const centerX = screenUtils.getDesignCenterX(); // 180

        // Main rectangle: from top of viewport down to this.height, full viewport width
        this.topRectangle.setPosition(centerX, viewportTop);
        this.topRectangle.setDisplaySize(viewportWidth, this.height - viewportTop);

        // Bottom border sits right at this.height
        this.topRectangleBottomBorder.setPosition(centerX, this.height);
        this.topRectangleBottomBorder.setDisplaySize(viewportWidth, 2);
    }
}
