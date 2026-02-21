// -------------------------------------------------
// Meter - Base class for meters with mask-based fill bars
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";

export class Meter {
    constructor(scene, config) {
        this.scene = scene;
        this.baseAssetKey = config.baseAssetKey;
        this.x = config.x;
        this.y = config.y;
        this.origin = config.origin || { x: 0.5, y: 0.5 };
        this.depth = config.depth || 10;
        this.scale = config.scale || 1;
        this.fillColor = config.fillColor || 0xffffff;
        this.fillDirection = config.fillDirection || "left-to-right";
        this.isUI = config.isUI;
        // Fill bar offsets (in design-space coordinates)
        this.fillStartOffset = config.fillStartOffset || 0; // Offset from left edge
        this.fillEndOffset = config.fillEndOffset || 0; // Offset from right edge

        // Game objects
        this.baseImage = null;
        this.fillBar = null;

        // Fill state
        this.currentFill = 0;
        this.targetFill = 0;
        this.fillTween = null;

        // Dimensions (will be set after creation)
        this.baseWidth = 0;
        this.baseHeight = 0;
    }

    create() {
        if (!this.scene.assets.hasAsset(this.baseAssetKey)) {
            console.warn(`Meter: Missing asset for ${this.baseAssetKey}`);
            return;
        }

        // Get texture dimensions
        const baseTexture = this.scene.assets.getImage(this.baseAssetKey);
        const source = baseTexture.source[0];
        this.baseWidth = source.width;
        this.baseHeight = source.height;

        // Create base image via ImageManager
        this.baseImage = this.scene.imageManager.addImageWithConfig({
            assetKey: this.baseAssetKey,
            x: this.x,
            y: this.y,
            origin: { x: this.origin.x, y: this.origin.y },
            depth: this.depth + 0.1,
            scale: this.scale,
            isUI: this.isUI,
        });

        // Create fill bar as 1x1 image (tinted), managed via ImageManager - initially zero width
        const fillBarHeight = this.baseHeight * this.scale;
        // Calculate fill bar start position in design space accounting for left offset
        const fillBarXDesign = this.x - (this.baseWidth * this.scale) / 2 + this.fillStartOffset;
        const fillBarYDesign = this.y;
        this.fillBar = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: fillBarXDesign,
            y: fillBarYDesign,
            origin: { x: 0, y: 0.5 },
            depth: this.depth + 0.1,
            tint: this.fillColor,
            isUI: this.isUI,
        });
        this.fillBar.setDisplaySize(0, fillBarHeight);

        // Apply WebGL filter mask using mask image if available (Phaser 4)
        const maskKey = `${this.baseAssetKey}-mask`;
        if (this.scene.assets.hasAsset(maskKey)) {
            // Health meter mask was scaled to 50% in atlas, so multiply by 2.0 to compensate
            const maskScaleMultiplier = maskKey === "ui/health-meter-mask" ? 2.0 : 1.0;
            const maskImage = this.scene.imageManager.addImageWithConfig({
                assetKey: maskKey,
                x: this.x,
                y: this.y,
                origin: { x: this.origin.x, y: this.origin.y },
                depth: this.depth,
                scale: this.scale * maskScaleMultiplier,
                isUI: this.isUI,
            });
            if (maskImage) {
                maskImage.setVisible(false);
                // Enable filters first; then add a mask in external context
                if (this.fillBar.enableFilters) {
                    this.fillBar.enableFilters();
                    if (this.fillBar.filters && this.fillBar.filters.external && this.fillBar.filters.external.addMask) {
                        this.fillBar.filters.external.addMask(maskImage);
                    }
                }
            }
        }

        // Initialize fill to 0
        this.setFill(0, false);
    }

    /**
     * Set the fill percentage (0.0 to 1.0)
     * @param {number} percentage - Fill percentage from 0.0 to 1.0
     * @param {boolean} animate - Whether to animate the change (default: true)
     */
    setFill(percentage, animate = true) {
        const clampedPercentage = Math.max(0, Math.min(1, percentage));
        this.targetFill = clampedPercentage;

        if (!this.fillBar) {
            return;
        }

        // Stop any existing tween
        if (this.fillTween) {
            this.fillTween.stop();
        }

        if (animate) {
            // Animate from current fill to target fill
            this.fillTween = this.scene.tweens.add({
                targets: this,
                currentFill: clampedPercentage,
                duration: 400, // 400ms animation
                ease: "Power2.easeOut",
                onUpdate: () => {
                    this.updateFillBar(this.currentFill);
                },
                onComplete: () => {
                    this.currentFill = clampedPercentage;
                    this.fillTween = null;
                },
            });
        } else {
            // Set immediately
            this.currentFill = clampedPercentage;
            this.updateFillBar(clampedPercentage);
        }
    }

    /**
     * Update the fill bar width to show the correct fill percentage
     * @param {number} percentage - Fill percentage from 0.0 to 1.0
     */
    updateFillBar(percentage) {
        if (!this.fillBar) return;

        const fillBarHeight = this.baseHeight * this.scale;

        // For left-to-right fill, change the width of the fill bar
        if (this.fillDirection === "left-to-right") {
            // Calculate the fillable width (base width minus both offsets)
            const fillableWidth = (this.baseWidth - this.fillStartOffset - this.fillEndOffset) * this.scale;
            // Calculate the actual fill width based on percentage
            const fillWidth = fillableWidth * percentage;
            this.fillBar.setDisplaySize(fillWidth, fillBarHeight);
        } else {
            const fillableWidth = (this.baseWidth - this.fillStartOffset - this.fillEndOffset) * this.scale;
            this.fillBar.setDisplaySize(fillableWidth, fillBarHeight);
        }
    }

    /**
     * Update layout when screen size changes
     */
    layout() {
        if (!this.baseImage || !this.fillBar) {
            return;
        }

        // Recalculate position
        const pos = screenUtils.designToScreenPosition(this.x, this.y);

        // Recalculate scale
        const baseTexture = this.scene.assets.getImage(this.baseAssetKey);
        const source = baseTexture.source[0];
        this.baseWidth = source.width;
        this.baseHeight = source.height;

        // Reposition fill bar at the left edge of the base image + start offset
        const fillBarXDesign = this.x - this.baseWidth / 2 + this.fillStartOffset;
        const fillBarPos = screenUtils.designToScreenPosition(fillBarXDesign, this.y);
        this.fillBar.setPosition(fillBarPos.x, fillBarPos.y);

        // Update fill bar to maintain current percentage
        this.updateFillBar(this.currentFill);
    }

    /**
     * Show the meter
     */
    show() {
        if (this.baseImage) {
            this.baseImage.setVisible(true);
        }
        if (this.fillBar) {
            this.fillBar.setVisible(true);
        }
    }

    /**
     * Hide the meter
     */
    hide() {
        if (this.baseImage) {
            this.baseImage.setVisible(false);
        }
        if (this.fillBar) {
            this.fillBar.setVisible(false);
        }
    }

    /**
     * Destroy the meter and clean up
     */
    destroy() {
        if (this.fillTween) {
            this.fillTween.stop();
            this.fillTween = null;
        }

        if (this.baseImage) {
            this.scene.imageManager.destroyImage(this.baseImage);
            this.baseImage = null;
        }

        if (this.fillBar) {
            this.scene.imageManager.destroyImage(this.fillBar);
            this.fillBar = null;
        }
    }
}
