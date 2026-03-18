// -------------------------------------------------
// PlayButton - Play button UI element
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { openStoreLink } from "../../utils/browser-utils.js";

export class PlayButton {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.playButton = null;
        this.pulseTween = null;
        this.playNowButtonBottomCenter = options.playNowButtonBottomCenter === true;
    }

    create() {
        const baseScale = 0.25;
        const initScale = this.playNowButtonBottomCenter ? baseScale * 1.6 : baseScale;
        // Create play button image in screen space
        this.playButton = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/play-now-button",
            origin: { x: 0.5, y: 0.5 },
            depth: 101,
            scale: initScale,
            isUI: true,
        });

        if (!this.playButton) {
            console.warn("PlayButton: Failed to load ui/play-now-button asset");
            return;
        }

        // Make the button interactive so it can receive pointer events
        this.playButton.setInteractive({ useHandCursor: true });

        // Add a subtle, looping scale tween to make the button gently pulse
        // Note: we cannot use scale in the tween because it doesn't call setScale on the image object.
        // Instead we create a tweenable object and we apply the scale to the image object in the onUpdate callback.
        const targetScale = this.playButton.scaleX * 1.05;
        this.pulseTween = this.scene.tweens.add({
            targets: this.playButton,
            scaleX: targetScale,
            scaleY: targetScale,
            duration: 800,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut",
        });

        // Add click handler to open Google Play Store
        this.playButton.on("pointerdown", () => {
            // Tell the scene to ignore this tap in its global tap handler
            if (this.scene) {
                this.scene.ignoreNextTapFromUI = true;
            }

            // Open Google Play Store to punko.io game
            openStoreLink();
        });
    }

    /**
     * Update the play button position when viewport changes
     * X position is calculated from viewport width, Y position uses design-space conversion
     * @param {number} width - New viewport width
     * @param {number} height - New viewport height
     */
    layout() {
        if (!this.playButton) {
            return;
        }
        if (this.playNowButtonBottomCenter) {
            const centerX = screenUtils.getDesignCenterX();
            const bottomY = screenUtils.getViewportBottomInDesign() - 50;
            this.playButton.setPosition(centerX, bottomY);
            return;
        }
        const leftEdge = screenUtils.screenToDesignX(0);
        this.playButton.setPosition(leftEdge + 60, 115);
    }
}
