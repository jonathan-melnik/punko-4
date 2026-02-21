// -------------------------------------------------
// RetryScreen - Full screen overlay with retry and play now buttons
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { openStoreLink } from "../../utils/browser-utils.js";
import { ResultsScreen } from "./ResultsScreen.js";
import { versionsConfig } from "../../config/game-config.js";

export class RetryScreen extends ResultsScreen {
    constructor(scene) {
        super(scene);
        this.retryButton = null;
        this.retryPulseTween = null;
        this.playNowButton = null;
        this.playNowPulseTween = null;
    }

    /**
     * Create message text below logo
     */
    createMessageText() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        this.messageText = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/aright-lets-turn-text",
            x: centerX,
            y: centerY - 40,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 1,
            scale: 0.75, // 0.3 * 1.25 (texture was scaled to 80% in atlas)
            alpha: 0,
            isUI: true,
        });
        this.messageText.setVisible(false);
    }

    /**
     * Create retry and play now buttons
     */
    createButtons() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        if (versionsConfig.useRetryButtonAtEnd) {
            // Create retry button
            this.retryButton = this.scene.imageManager.addImageWithConfig({
                assetKey: "ui/retry-button",
                x: centerX,
                y: centerY + 120,
                origin: { x: 0.5, y: 0.5 },
                depth: this.depth + 1,
                scale: 0.7,
                alpha: 0,
                isUI: true,
            });
            this.retryButton.setVisible(false);
            this.retryButton.setInteractive({ useHandCursor: true });
        }

        // Create play now button
        this.playNowButton = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/play-now-button",
            x: centerX,
            y: centerY + (versionsConfig.useRetryButtonAtEnd ? 225 : 175),
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 1,
            scale: 0.7,
            alpha: 0,
            isUI: true,
        });
        this.playNowButton.setVisible(false);
        this.playNowButton.setInteractive({ useHandCursor: true });
    }

    /**
     * Setup button click handlers
     */
    setupButtonHandlers() {
        if (versionsConfig.useRetryButtonAtEnd) {
            this.retryButton.on("pointerdown", () => {
                // Tell the scene to ignore this tap in its global tap handler
                if (this.scene) {
                    this.scene.ignoreNextTapFromUI = true;
                }

                // Start a fresh game scene (stops current scene and starts new one)
                this.scene.scene.start("GameScene");
            });
        }
        this.playNowButton.on("pointerdown", () => {
            // Tell the scene to ignore this tap in its global tap handler
            if (this.scene) {
                this.scene.ignoreNextTapFromUI = true;
            }

            // Open Google Play Store to punko.io game
            openStoreLink();
        });
    }

    /**
     * Create button-specific pulse animations
     */
    createButtonPulseAnimations() {
        if (versionsConfig.useRetryButtonAtEnd) {
            // Pulse animation for retry button
            const retryTargetScale = this.retryButton.scaleX * 1.1;
            this.retryPulseTween = this.scene.tweens.add({
                targets: this.retryButton,
                scaleX: retryTargetScale,
                scaleY: retryTargetScale,
                duration: 800,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut",
                onUpdate: (tween, target, key, current, previous, param) => {
                    this.retryButton.scaleX = current;
                    this.retryButton.scaleY = current;
                },
            });
        }

        // Pulse animation for play now button
        const playNowTargetScale = this.playNowButton.scaleX * 1.1;
        this.playNowPulseTween = this.scene.tweens.add({
            targets: this.playNowButton,
            scaleX: playNowTargetScale,
            scaleY: playNowTargetScale,
            duration: 800,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut",
        });
    }

    /**
     * Get all buttons that should be shown/hidden
     * @returns {Array} Array of button objects
     */
    getButtons() {
        if (versionsConfig.useRetryButtonAtEnd) {
            return [this.retryButton, this.playNowButton];
        }
        return [this.playNowButton];
    }

    /**
     * Get all button pulse tweens
     * @returns {Array} Array of tween objects corresponding to buttons
     */
    getButtonPulseTweens() {
        if (versionsConfig.useRetryButtonAtEnd) {
            return [this.retryPulseTween, this.playNowPulseTween];
        }
        return [this.playNowPulseTween];
    }
}
