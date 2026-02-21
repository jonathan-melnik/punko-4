// -------------------------------------------------
// Red Border Manager - Handles red border alert effects
// -------------------------------------------------

import { soundManager } from "../../managers/sound-manager.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { eventBus, events } from "../eventBus.js";

export class RedBorderManager {
    constructor(scene) {
        this.scene = scene;
        this.redBorder = null;
        this.redBorderPulseTween = null;
    }

    /**
     * Create the red border alert image
     */
    create() {
        // Get red border image dimensions from atlas
        const result = this.scene.assets.findAtlasFrame("red-border");
        if (!result) {
            console.warn("Red border: frame not found in any atlas");
            return;
        }

        // Create image directly in screen space (not using imageManager's design-space conversion)
        // Since it's a UI element, we'll position it directly in screen coordinates
        this.redBorder = this.scene.add.image(0, 0, result.atlasKey, result.frameName);
        this.redBorder.setOrigin(0.5, 0.5);
        this.redBorder.setDepth(100);
        this.redBorder.setAlpha(0);
        this.redBorder.isUI = true;

        this.layout();

        eventBus.emit(events.gameObject.created, this.redBorder, true);
    }

    /**
     * Show the red border with fade in and pulsing animation
     * @param {number} duration - Fade in duration in ms (default: 500)
     */
    show() {
        if (!this.redBorder) {
            return;
        }

        // Play alarm sound
        soundManager.playSound("sfx/sfxGP_alarm");

        // Stop any existing pulse tween
        if (this.redBorderPulseTween) {
            this.scene.tweens.killTweensOf(this.redBorder);
            this.redBorderPulseTween = null;
        }

        this.redBorder.setVisible(true);

        // Fade in
        this.scene.tweens.add({
            targets: this.redBorder,
            alpha: 1,
            duration: 400,
            ease: "Quad.easeOut",
            onComplete: () => {
                // Start pulsing animation (fade in and out continuously)
                this.redBorderPulseTween = this.scene.tweens.add({
                    targets: this.redBorder,
                    alpha: { from: 1, to: 0.6 },
                    duration: 300,
                    ease: "Sine.easeInOut",
                    yoyo: true,
                    repeat: -1,
                });
            },
        });
    }

    /**
     * Hide the red border with fade out
     * @param {number} duration - Fade out duration in ms (default: 500)
     */
    hide(duration = 500) {
        if (!this.redBorder) {
            return;
        }

        // Stop pulsing animation
        if (this.redBorderPulseTween) {
            this.scene.tweens.killTweensOf(this.redBorder);
            this.redBorderPulseTween = null;
        }

        // Fade out
        this.scene.tweens.add({
            targets: this.redBorder,
            alpha: 0,
            duration: duration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.redBorder.setVisible(false);
            },
        });
    }

    /**
     * Update the red border size and position when viewport changes
     */
    layout() {
        if (!this.redBorder) {
            return;
        }

        // Position at design center (UI camera zoom places this at screen center)
        this.redBorder.setPosition(screenUtils.getDesignCenterX(), screenUtils.getDesignCenterY());

        // Get red border image dimensions
        const texture = this.scene.assets.getImage("red-border");
        if (!texture) {
            return;
        }

        const source = texture.source[0];
        const imageWidth = source.width;
        const imageHeight = source.height;

        // Calculate scale to cover entire viewport in design space
        const viewportDesignWidth = screenUtils.getViewportRightInDesign() - screenUtils.getViewportLeftInDesign();
        const viewportDesignHeight = screenUtils.getViewportBottomInDesign() - screenUtils.getViewportTopInDesign();
        const scaleX = viewportDesignWidth / imageWidth;
        const scaleY = viewportDesignHeight / imageHeight;

        this.redBorder.setScale(scaleX, scaleY);
    }
}
