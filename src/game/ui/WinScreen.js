// -------------------------------------------------
// WinScreen - Full screen overlay with YOU WIN! images
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { Confetti } from "./Confetti.js";
import { openStoreLink } from "../../utils/browser-utils.js";
import { versionsConfig } from "../../config/game-config.js";
import DarkOverlay from "../fx/DarkOverlay.js";

export class WinScreen {
    constructor(scene) {
        this.scene = scene;
        this.darkBackground = null;
        this.winBackground = null;
        this.winRays = null;
        this.winLabel = null;
        this.raysRotationTween = null;
        this.isVisible = false;
        this.depth = 199; // Below you win screen (200)
        this.confetti = new Confetti(scene, this.depth + 0.5);
        this.playNowButton = null;
        this.playNowPulseTween = null;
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
        this.darkBackground.setVisible(false);

        // Create you-win background image
        this.winBackground = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/you-win-background",
            x: centerX,
            y: centerY - 100,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 1,
            alpha: 0,
            isUI: true,
            scale: 1.6,
        });

        if (!this.winBackground) {
            console.warn("WinScreen: Failed to load ui/you-win-background asset");
            return;
        }
        this.winBackground.setVisible(false);

        // Create you-win rays image
        this.winRays = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/you-win-rays",
            x: centerX + 5,
            y: centerY - 100,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 2,
            scale: 1.333,
            alpha: 0,
            isUI: true,
        });

        if (!this.winRays) {
            console.warn("WinScreen: Failed to load ui/you-win-rays asset");
            return;
        }
        this.winRays.setVisible(false);

        // Create you-win label image
        this.winLabel = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/you-win-label",
            x: centerX,
            y: centerY - 100,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 3,
            alpha: 0,
            scale: 0,
            isUI: true,
        });

        if (!this.winLabel) {
            console.warn("WinScreen: Failed to load ui/you-win-label asset");
            return;
        }
        this.winLabel.setVisible(false);

        // Create play now button if showPlayNowInWinScreen is enabled
        if (versionsConfig.showPlayNowInWinScreen) {
            this.playNowButton = this.scene.imageManager.addImageWithConfig({
                assetKey: "ui/play-now-button",
                x: centerX,
                y: centerY + 55,
                origin: { x: 0.5, y: 0.5 },
                depth: this.depth + 4,
                scale: 0.7,
                alpha: 0,
                isUI: true,
            });
            if (this.playNowButton) {
                this.playNowButton.setVisible(false);
                this.playNowButton.setInteractive({ useHandCursor: true });
                this.playNowButton.on("pointerdown", () => {
                    // Tell the scene to ignore this tap in its global tap handler
                    if (this.scene) {
                        this.scene.ignoreNextTapFromUI = true;
                    }
                    // Open Google Play Store to punko.io game
                    openStoreLink();
                });
            }
        }
    }

    /**
     * Show the win screen with fade in animation
     * @param {number} fadeDuration - Fade in duration in ms (default: 300)
     */
    show(fadeDuration = 300) {
        if (this.isVisible) {
            return;
        }

        this.isVisible = true;

        if (!this.darkBackground || !this.winBackground || !this.winRays || !this.winLabel) {
            return;
        }

        // Stop any existing fade tweens
        this.scene.tweens.killTweensOf(this.darkBackground);
        this.scene.tweens.killTweensOf(this.winBackground);
        this.scene.tweens.killTweensOf(this.winRays);
        this.scene.tweens.killTweensOf(this.winLabel);

        // Stop rotation tween if it exists
        if (this.raysRotationTween) {
            this.scene.tweens.killTweensOf(this.winRays);
            this.raysRotationTween = null;
        }

        // Stop play now button pulse tween if it exists
        if (this.playNowPulseTween) {
            this.scene.tweens.killTweensOf(this.playNowButton);
            this.playNowPulseTween = null;
        }

        // Show elements
        this.darkBackground.setVisible(true);
        this.winBackground.setVisible(true);
        this.winRays.setVisible(true);
        this.winLabel.setVisible(true);
        if (this.playNowButton) {
            this.playNowButton.setVisible(true);
        }

        // Fade in dark background
        this.scene.tweens.add({
            targets: this.darkBackground,
            alpha: 0.5,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        // Fade in background image (remains static)
        this.scene.tweens.add({
            targets: this.winBackground,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        // Fade in rays image, then start continuous rotation
        this.scene.tweens.add({
            targets: this.winRays,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                // Start continuous rotation
                this.raysRotationTween = this.scene.tweens.add({
                    targets: this.winRays,
                    rotation: Math.PI * 2,
                    duration: 3000,
                    repeat: -1,
                    ease: "Linear",
                });
            },
        });

        // Pop in label with scale animation
        // The label was created with scale: 0, so it starts at scale 0
        // To animate to natural size, we need to get the scale that would be applied for value 1.0
        // Since images without scale config default to 1.0, we animate to the screen-space equivalent of 1.0
        const finalScale = 1.2;
        // Ensure label starts at scale 0
        this.winLabel.setScale(0, 0);
        this.scene.tweens.add({
            targets: this.winLabel,
            scale: finalScale,
            alpha: 1,
            duration: fadeDuration,
            ease: "Back.easeOut",
        });

        // Fade in play now button if enabled
        if (this.playNowButton) {
            this.playNowButton.setScale(0.7);
            this.scene.tweens.add({
                targets: this.playNowButton,
                alpha: 1,
                duration: fadeDuration,
                ease: "Quad.easeOut",
                onComplete: () => {
                    // Start pulse animation for play now button
                    const targetScale = this.playNowButton.scaleX * 1.1;
                    this.playNowPulseTween = this.scene.tweens.add({
                        targets: this.playNowButton,
                        scaleX: targetScale,
                        scaleY: targetScale,
                        duration: 800,
                        yoyo: true,
                        repeat: -1,
                        ease: "Sine.easeInOut",
                    });
                },
            });
        }

        // Start confetti effect
        this.confetti.startConfetti();
    }

    /**
     * Hide the win screen with fade out animation
     * @param {number} fadeDuration - Fade out duration in ms (default: 300)
     */
    hide(fadeDuration = 300) {
        if (!this.isVisible) {
            return;
        }

        this.isVisible = false;

        if (!this.darkBackground || !this.winBackground || !this.winRays || !this.winLabel) {
            return;
        }

        // Stop confetti effect
        this.confetti.stopConfetti();

        // Stop any existing fade tweens
        this.scene.tweens.killTweensOf(this.darkBackground);
        this.scene.tweens.killTweensOf(this.winBackground);
        this.scene.tweens.killTweensOf(this.winRays);
        this.scene.tweens.killTweensOf(this.winLabel);

        // Stop rotation tween if it exists
        if (this.raysRotationTween) {
            this.scene.tweens.killTweensOf(this.winRays);
            this.raysRotationTween = null;
        }

        // Stop play now button pulse tween if it exists
        if (this.playNowPulseTween) {
            this.scene.tweens.killTweensOf(this.playNowButton);
            this.playNowPulseTween = null;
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

        // Fade out background image
        this.scene.tweens.add({
            targets: this.winBackground,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.winBackground.setVisible(false);
            },
        });

        // Fade out rays image
        this.scene.tweens.add({
            targets: this.winRays,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.winRays.setVisible(false);
            },
        });

        // Fade out label image
        this.scene.tweens.add({
            targets: this.winLabel,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.winLabel.setVisible(false);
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
                    this.playNowButton.setVisible(false);
                },
            });
        }
    }
}
