// -------------------------------------------------
// YouWinScreen - Full screen overlay with play now button
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { soundManager } from "../../managers/sound-manager.js";
import { openStoreLink } from "../../utils/browser-utils.js";
import { ResultsScreen } from "./ResultsScreen.js";

export class YouWinScreen extends ResultsScreen {
    constructor(scene) {
        super(scene);
        this.playNowButton = null;
        this.playNowPulseTween = null;
    }

    /**
     * Create message image below logo
     */
    createMessageText() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        this.messageText = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/go-to-next-stage-now",
            x: centerX,
            y: centerY,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 1,
            scale: 0.75,
            alpha: 0,
            isUI: true,
        });
    }

    /**
     * Create play now button
     */
    createButtons() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        this.playNowButton = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/play-now-button",
            x: centerX,
            y: centerY + 175,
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
        return [this.playNowButton];
    }

    /**
     * Get all button pulse tweens
     * @returns {Array} Array of tween objects corresponding to buttons
     */
    getButtonPulseTweens() {
        return [this.playNowPulseTween];
    }

    /**
     * Hook for screen-specific show logic (play sound)
     */
    onShow() {
        // Play jingle sound
        soundManager.playSound("sfx/012_jingle");
    }
}
