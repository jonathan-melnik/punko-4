// -------------------------------------------------
// SurviveTheZombies - Survive the zombies UI images
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";

export class SurviveTheZombies {
    constructor(scene) {
        this.scene = scene;
        this.surviveTheZombiesImage = null;
        this.skullImage = null;
    }

    create() {
        // Position at viewport center with offsets
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        // Create under attack image in screen space
        this.surviveTheZombiesImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/under-attack",
            x: centerX,
            y: centerY - 50,
            origin: { x: 0.5, y: 0.5 },
            depth: 100,
            scale: 0.6,
            alpha: 0,
            isUI: true,
        });

        // Create skull image in screen space
        this.skullImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/skull",
            x: centerX,
            y: centerY - 100,
            origin: { x: 0.5, y: 0.5 },
            depth: 100,
            scale: 0.6,
            alpha: 0,
            isUI: true,
        });
    }

    /**
     * Show the survive the zombies UI images with fade in
     * @param {number} fadeDuration - Fade in duration in ms (default: 500)
     */
    show(fadeDuration = 500) {
        if (!this.surviveTheZombiesImage || !this.skullImage) {
            return;
        }

        // Stop any existing tweens
        this.scene.tweens.killTweensOf(this.surviveTheZombiesImage);
        this.scene.tweens.killTweensOf(this.skullImage);

        // Fade in both images
        this.scene.tweens.add({
            targets: this.surviveTheZombiesImage,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        this.scene.tweens.add({
            targets: this.skullImage,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });
    }

    /**
     * Hide the survive the zombies UI images with fade out
     * @param {number} fadeDuration - Fade out duration in ms (default: 500)
     */
    hide(fadeDuration = 500) {
        if (!this.surviveTheZombiesImage || !this.skullImage) {
            return;
        }

        // Stop any existing tweens
        this.scene.tweens.killTweensOf(this.surviveTheZombiesImage);
        this.scene.tweens.killTweensOf(this.skullImage);

        // Fade out both images
        this.scene.tweens.add({
            targets: this.surviveTheZombiesImage,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.surviveTheZombiesImage.setVisible(false);
            },
        });

        this.scene.tweens.add({
            targets: this.skullImage,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.skullImage.setVisible(false);
            },
        });
    }
}
