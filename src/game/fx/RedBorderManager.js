// -------------------------------------------------
// Red Border Manager - Handles red border alert effects
// -------------------------------------------------

import { soundManager } from "../../managers/sound-manager.js";
import { screenUtils } from "../../utils/screen-utils.js";

export class RedBorderManager {
    constructor(scene) {
        this.scene = scene;
        this.redBorder = null;
        this.redBorderPulseTween = null;
    }

    /**
     * Layout for red border: center in design space and scale to cover viewport
     */
    redBorderLayout(img) {
        img.setPosition(screenUtils.getDesignCenterX(), screenUtils.getDesignCenterY());
        const frame = img.frame;
        const imageWidth = frame.width;
        const imageHeight = frame.height;
        const viewportDesignWidth = screenUtils.getViewportRightInDesign() - screenUtils.getViewportLeftInDesign();
        const viewportDesignHeight = screenUtils.getViewportBottomInDesign() - screenUtils.getViewportTopInDesign();
        const scaleX = viewportDesignWidth / imageWidth;
        const scaleY = viewportDesignHeight / imageHeight;
        img.setScale(scaleX, scaleY);
    }

    /**
     * Create the red border alert image
     */
    create() {
        if (!this.scene.assets.findAtlasFrame("red-border")) {
            console.warn("Red border: frame not found in any atlas");
            return;
        }

        try {
            this.redBorder = this.scene.imageManager.addImageWithConfig({
                assetKey: "red-border",
                depth: 100,
                alpha: 0,
                visible: false,
                isUI: true,
                layout: (img) => this.redBorderLayout(img),
            });
        } catch (e) {
            console.warn("Red border: failed to create image", e);
            return;
        }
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

}
