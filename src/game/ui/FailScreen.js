// -------------------------------------------------
// FailScreen - Full screen overlay with FAIL image
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { versionsConfig } from "../../config/game-config.js";
import DarkOverlay from "../fx/DarkOverlay.js";
import Button from "./Button.js";

export class FailScreen {
    constructor(scene) {
        this.scene = scene;
        this.darkBackground = null;
        this.failImage = null;
        this.isVisible = false;
        this.depth = 199; // Below retry screen (200)
        this.playNowButton = null;
    }

    create() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        // Create dark background covering the entire screen
        this.darkBackground = new DarkOverlay(this.scene, {
            depth: this.depth,
            isUI: true,
        });
        this.scene.imageManager.addImageObject(this.darkBackground);

        // Create FAIL image in the center
        this.failImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/fail",
            x: centerX,
            y: centerY - 30,
            depth: this.depth + 1,
            alpha: 0,
            scale: 0,
            isUI: true,
        });

        if (!this.failImage) {
            console.warn("FailScreen: Failed to load ui/fail asset");
            return;
        }

        this.darkBackground.setVisible(false);
        this.failImage.setVisible(false);

        // Create play now button if showPlayNowInFailScreen is enabled
        if (versionsConfig.showPlayNowInFailScreen || versionsConfig.showRetryInFailScreen) {
            const text = versionsConfig.showPlayNowInFailScreen ? "PLAY NOW" : "RETRY";
            this.playNowButton = new Button(this.scene, { text: text, isUI: true });
            this.playNowButton.setPosition(centerX, centerY + 175);
            this.playNowButton.setDepth(this.depth + 2);
            this.playNowButton.setScale(0.65);
            this.playNowButton.setFontSize(versionsConfig.showPlayNowInFailScreen ? 40 : 50);
            this.playNowButton.alpha = 0;
            this.playNowButton.visible = false;
            this.playNowButton.opensStoreLink = true;
        }
    }

    /**
     * Show the fail screen with fade in animation
     * @param {number} fadeDuration - Fade in duration in ms (default: 300)
     */
    show(fadeDuration = 300) {
        if (this.isVisible) {
            return;
        }

        this.isVisible = true;

        if (!this.darkBackground || !this.failImage) {
            return;
        }

        // Stop any existing fade tweens
        this.scene.tweens.killTweensOf(this.darkBackground);
        this.scene.tweens.killTweensOf(this.failImage);

        // Stop play now button pulse if active
        if (this.playNowButton) {
            this.playNowButton.pulse = false;
        }

        // Show elements
        this.darkBackground.setVisible(true);
        this.failImage.setVisible(true);
        if (this.playNowButton) {
            this.playNowButton.visible = true;
        }

        // Fade in dark background
        this.scene.tweens.add({
            targets: this.darkBackground,
            alpha: 0.6,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        // Fade in FAIL image
        this.scene.tweens.add({
            targets: this.failImage,
            alpha: 1,
            duration: fadeDuration,
            onUpdate: (tween, target, key, current, previous, param) => {
                this.failImage.setAlpha(current);
            },
            ease: "Back.easeOut",
        });

        this.scene.tweens.add({
            targets: this.failImage,
            scale: 0.8,
            duration: fadeDuration,
            ease: "Back.easeOut",
        });

        // Fade in play now button if enabled
        if (this.playNowButton) {
            this.scene.tweens.add({
                targets: this.playNowButton,
                alpha: 1,
                duration: fadeDuration,
                ease: "Quad.easeOut",
                onComplete: () => {
                    this.playNowButton.pulse = true;
                },
            });
        }
    }

    /**
     * Hide the fail screen with fade out animation
     * @param {number} fadeDuration - Fade out duration in ms (default: 300)
     */
    hide(fadeDuration = 300) {
        if (!this.isVisible) {
            return;
        }

        this.isVisible = false;

        if (!this.darkBackground || !this.failImage) {
            return;
        }

        // Stop any existing fade tweens
        this.scene.tweens.killTweensOf(this.darkBackground);
        this.scene.tweens.killTweensOf(this.failImage);

        // Stop play now button pulse if active
        if (this.playNowButton) {
            this.playNowButton.pulse = false;
        }

        // Fade out dark background
        this.scene.tweens.add({
            targets: this.darkBackground,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.darkBackground.setVisible(false);
            },
        });

        // Fade out FAIL image
        this.scene.tweens.add({
            targets: this.failImage,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.failImage.setVisible(false);
            },
        });

        // Fade out play now button if enabled
        if (this.playNowButton) {
            this.scene.tweens.add({
                targets: this.playNowButton,
                alpha: 0,
                duration: fadeDuration,
                ease: "Quad.easeOut",
                onComplete: () => {
                    this.playNowButton.visible = false;
                },
            });
        }
    }
}
