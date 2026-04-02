// -------------------------------------------------
// SideFrameContainer - Left/right letterbox bars with inner border
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";

const OFFSET = -3;

export class SideFrameContainer {
    constructor(scene, baseDepth = 14) {
        this.scene = scene;
        this.baseDepth = baseDepth;
        this.leftFill = null;
        this.rightFill = null;
        this.leftInnerBorder = null;
        this.rightInnerBorder = null;
    }

    create() {
        const viewportTop = screenUtils.getViewportTopInDesign();
        const viewportBottom = screenUtils.getViewportBottomInDesign();
        const viewportLeft = screenUtils.getViewportLeftInDesign();
        const viewportRight = screenUtils.getViewportRightInDesign();
        const designW = screenUtils.getDesignWidth();
        const h = viewportBottom - viewportTop;
        const leftW = Math.max(0, 0 - viewportLeft);
        const rightW = Math.max(0, viewportRight - designW);

        this.leftFill = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: viewportLeft + OFFSET,
            y: viewportTop,
            origin: { x: 0, y: 0 },
            depth: this.baseDepth,
            tint: 0x224B93,
            isUI: true,
        });
        this.leftFill.setDisplaySize(leftW, h);
        this.leftFill.setVisible(leftW > 0);

        // this.leftInnerBorder = this.scene.imageManager.addImageWithConfig({
        //     assetKey: "white-pixel",
        //     x: 0,
        //     y: viewportTop,
        //     origin: { x: 1, y: 0 },
        //     depth: this.baseDepth,
        //     tint: 0xff000000,
        //     isUI: true,
        // });
        // this.leftInnerBorder.setDisplaySize(2, h);
        // this.leftInnerBorder.setVisible(leftW > 0);

        this.rightFill = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: designW - OFFSET,
            y: viewportTop,
            origin: { x: 0, y: 0 },
            depth: this.baseDepth,
            tint: 0x224B93,
            isUI: true,
        });
        this.rightFill.setDisplaySize(rightW, h);
        this.rightFill.setVisible(rightW > 0);

        // this.rightInnerBorder = this.scene.imageManager.addImageWithConfig({
        //     assetKey: "white-pixel",
        //     x: designW,
        //     y: viewportTop,
        //     origin: { x: 0, y: 0 },
        //     depth: this.baseDepth,
        //     tint: 0xff000000,
        //     isUI: true,
        // });
        // this.rightInnerBorder.setDisplaySize(2, h);
        // this.rightInnerBorder.setVisible(rightW > 0);
    }

    layout() {
        const viewportTop = screenUtils.getViewportTopInDesign();
        const viewportBottom = screenUtils.getViewportBottomInDesign();
        const viewportLeft = screenUtils.getViewportLeftInDesign();
        const viewportRight = screenUtils.getViewportRightInDesign();
        const designW = screenUtils.getDesignWidth();
        const h = viewportBottom - viewportTop;
        const leftW = Math.max(0, 0 - viewportLeft);
        const rightW = Math.max(0, viewportRight - designW);

        if (this.leftFill) {
            this.leftFill.setPosition(viewportLeft + OFFSET, viewportTop);
            this.leftFill.setDisplaySize(leftW, h);
            this.leftFill.setVisible(leftW > 0);
        }

        if (this.leftInnerBorder) {
            this.leftInnerBorder.setPosition(OFFSET, viewportTop);
            this.leftInnerBorder.setDisplaySize(2, h);
            this.leftInnerBorder.setVisible(leftW > 0);
        }

        if (this.rightFill) {
            this.rightFill.setPosition(designW - OFFSET, viewportTop);
            this.rightFill.setDisplaySize(rightW, h);
            this.rightFill.setVisible(rightW > 0);
        }

        if (this.rightInnerBorder) {
            this.rightInnerBorder.setPosition(designW - OFFSET, viewportTop);
            this.rightInnerBorder.setDisplaySize(2, h);
            this.rightInnerBorder.setVisible(rightW > 0);
        }
    }
}
