// -------------------------------------------------
// SideFrameContainer - Left/right letterbox bars with inner border
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { TREES_DEPTH } from "../../config/depth-config.js";

const OFFSET = -35;
/** Positive offset from playfield edges; left column at `-TREES_OFFSET`, right at `designW + TREES_OFFSET`. */
const TREES_OFFSET = 30;

const TREE_MAX_PER_SIDE = 48;
const TREE_MIN_VERTICAL_GAP = 14;
const TREE_TOP_PAD = 20;
const TREE_BOTTOM_PAD = 20;

/** Stable 0..1 pseudo-random for layout noise (same inputs => same values across resizes). */
function detRand(index, salt) {
    const x = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453123;
    return x - Math.floor(x);
}

export class SideFrameContainer {
    constructor(scene, baseDepth = 14) {
        this.scene = scene;
        this.baseDepth = baseDepth;
        this.leftFill = null;
        this.rightFill = null;
        this.leftInnerBorder = null;
        this.rightInnerBorder = null;
        this.leftTrees = [];
        this.rightTrees = [];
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
            tint: 0x28344A,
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
            tint: 0x28344A,
            isUI: true,
        });
        this.rightFill.setDisplaySize(rightW, h);
        this.rightFill.setVisible(rightW > 0);

        for (let i = 0; i < TREE_MAX_PER_SIDE; i++) {
            const leftTree = this.scene.imageManager.addImageWithConfig({
                assetKey: "tree-1",
                x: 0,
                y: 0,
                origin: { x: 0.5, y: 1 },
                depth: TREES_DEPTH,
                scale: 0.4,
                isUI: true,
                visible: false,
            });
            this.leftTrees.push(leftTree);

            const rightTree = this.scene.imageManager.addImageWithConfig({
                assetKey: "tree-1",
                x: 0,
                y: 0,
                origin: { x: 0.5, y: 1 },
                depth: TREES_DEPTH,
                scale: 0.4,
                flipX: true,
                isUI: true,
                visible: false,
            });
            this.rightTrees.push(rightTree);
        }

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

        this.layoutTreeColumn({
            trees: this.leftTrees,
            gutterW: leftW,
            show: leftW > 0,
            centerX: -TREES_OFFSET,
            maxJitterX: Math.min(16, leftW * 0.35),
            scaleCap: Math.min(0.48, 0.22 + leftW * 0.004),
            viewportTop,
            viewportBottom,
            flipX: false,
        });
        this.layoutTreeColumn({
            trees: this.rightTrees,
            gutterW: rightW,
            show: rightW > 0,
            centerX: designW + TREES_OFFSET,
            maxJitterX: Math.min(16, rightW * 0.35),
            scaleCap: Math.min(0.48, 0.22 + rightW * 0.004),
            viewportTop,
            viewportBottom,
            flipX: true,
        });
    }

    /** @param {{ trees: Phaser.GameObjects.Image[]; gutterW: number; show: boolean; centerX: number; maxJitterX: number; scaleCap: number; viewportTop: number; viewportBottom: number; flipX: boolean }} o */
    layoutTreeColumn(o) {
        const {
            trees,
            gutterW,
            show,
            centerX,
            maxJitterX,
            scaleCap,
            viewportTop,
            viewportBottom,
            flipX,
        } = o;
        const h = viewportBottom - viewportTop;
        const usableH = h - TREE_TOP_PAD - TREE_BOTTOM_PAD;
        if (!trees?.length || !show || usableH < TREE_MIN_VERTICAL_GAP) {
            for (const img of trees) {
                img.setVisible(false);
            }
            return;
        }

        const count = Math.min(
            trees.length,
            Math.max(1, Math.floor(usableH / TREE_MIN_VERTICAL_GAP)),
        );

        for (let i = 0; i < trees.length; i++) {
            const img = trees[i];
            if (i >= count) {
                img.setVisible(false);
                continue;
            }

            const frac = (i + 0.5) / count;
            const baseY = viewportTop + TREE_TOP_PAD + frac * usableH;
            const ySlot = usableH / count;
            const yJitter = (detRand(i, 1) - 0.5) * ySlot * 0.55;
            const xJitter = (detRand(i, 2) - 0.5) * 2 * maxJitterX;
            const scaleBase = 0.34 + detRand(i, 3) * 0.12;
            const scale = Math.min(scaleCap, scaleBase);
            const rotation = (detRand(i, 4) - 0.5) * 0.09;

            img.setPosition(centerX + xJitter, baseY + yJitter);
            img.setScale(scale);
            img.setRotation(rotation);
            img.setFlipX(flipX);
            img.setVisible(true);
        }
    }
}
