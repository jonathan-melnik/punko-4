// -------------------------------------------------
// ManaMeter - Mana meter with blue fill bar
// -------------------------------------------------
import { eventBus, events } from "../events/eventBus.js";
import { versionsConfig } from "../../config/game-config.js";

export class ManaMeter {
    constructor(scene, x, y, depth = 10) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.depth = depth;
        this.currentFill = 0;
        this.targetFill = 0;
        this.fillTween = null;

        const offsetX = 15;

        this.fillBarImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: this.x - 125,
            y: this.y,
            origin: { x: 0, y: 0.5 },
            depth: this.depth,
            tint: 0xf48aff,
        });

        this.emptyBarImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "mana-meter-empty-bar",
            x: this.x + offsetX,
            y: this.y,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth,
            scale: 0.62,
        });

        this.emptyDropletImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "mana-droplet-empty",
            x: this.x - 160 + offsetX,
            y: this.y - 7,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth,
            scale: 0.62,
        });

        this.dropletImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "mana-droplet",
            x: this.x - 160 + offsetX,
            y: this.y - 7,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth,
            scale: 0.62,
        });

        // Auto-fill configuration (from versionsConfig, default 2000)
        this.autoFillEnabled = true;
        this.autoFillDurationMs = versionsConfig.manaAutoFillDurationMs ?? 2000;
        this.autoFillProgress = 0;
        this.autoFillTween = null;
        // Mana count tracking (initial from versionsConfig, default 6)
        this.MAX_MANA = 22;
        this.manaCount = versionsConfig.initialMana ?? 6;
        this.manaText = null;

        const initialManaPercentage = this.manaCount / this.MAX_MANA;
        this.setFill(initialManaPercentage, false);

        // Create mana count text
        this.manaText = this.scene.textManager.addText({
            text: this.manaCount.toString(),
            x: this.emptyDropletImage.x,
            y: this.y,
            fill: "#ffffff",
            fontFamily: "'Lilita One', Arial, sans-serif",
            align: "center",
            depth: (this.depth || 10) + 0.3,
            strokeThickness: 12,
            scale: 0.5, // I had to scale up the fontSize and scale down the scale because of zoom(when I fix zoom I can remove this)
        });

        this.updateManaText();

        // Start auto-fill if enabled
        if (this.autoFillEnabled) {
            this.startAutoFill();
        }

        const texture = this.scene.assets.getImage("mana-droplet");
        if (texture && texture.source && texture.source[0]) {
            const src = texture.source[0];
            this.dropletSourceWidth = src.width;
            this.dropletSourceHeight = src.height;
        }

        this.updateDropletCrop(initialManaPercentage);

        // Set up event listeners for pause/unpause events
        // We setup them like this, so its easy to remove the listeners when the object is destroyed
        this.onGamePaused = () => {
            if (this.autoFillTween) {
                this.autoFillTween.pause();
            }
        };
        this.onGameUnpaused = () => {
            if (this.autoFillTween) {
                this.autoFillTween.resume();
            }
        };
        eventBus.on(events.game.gamePaused, this.onGamePaused);
        eventBus.on(events.game.gameUnpaused, this.onGameUnpaused);
    }

    /**
     * Begin a looping tween that fills from 0 -> 1 repeatedly
     */
    startAutoFill() {
        if (this.autoFillTween) {
            this.autoFillTween.stop();
            this.autoFillTween = null;
        }
        this.autoFillProgress = 0;
        this.autoFillTween = this.scene.tweens.add({
            targets: this,
            autoFillProgress: 1,
            duration: this.autoFillDurationMs,
            repeat: -1,
            yoyo: false,
            onUpdate: () => {
                const p = this.autoFillProgress;
                // Only update overlay image, not the fill bar
                this.updateDropletCrop(p);
            },
            onRepeat: () => {
                this.autoFillProgress = 0;
                // Increment mana count when overlay fills up, but only if not at max
                if (this.manaCount < this.MAX_MANA) {
                    this.manaCount += 1;
                    // Update fill bar to show current mana count (1/22, 2/22, ..., 22/22)
                    this.setFill(this.manaCount / this.MAX_MANA, true);
                    this.updateManaText();
                }
                // Stop auto-fill when reaching max mana
                if (this.manaCount >= this.MAX_MANA) {
                    this.stopAutoFill();
                }
            },
        });
    }

    /**
     * Stop the auto fill loop if running
     */
    stopAutoFill() {
        if (this.autoFillTween) {
            this.autoFillTween.stop();
            this.autoFillTween = null;
        }
        // Ensure overlay stays full when stopping at max mana
        this.autoFillProgress = 1.0;
    }

    /**
     * Update the mana count text display
     */
    updateManaText() {
        if (this.manaText) {
            this.manaText.setText(this.manaCount.toString());
            if (this.manaCount > 9) {
                this.manaText.setFontSize(2 * 30);
            } else {
                this.manaText.setFontSize(2 * 34);
            }
        }
    }

    /**
     * Consume mana, consuming whatever is available (minimum 0)
     * @param {number} amount - Amount of mana to consume
     * @returns {number} Actual amount of mana consumed
     */
    consumeMana(amount) {
        const actualConsumed = Math.min(amount, this.manaCount);
        this.manaCount = Math.max(0, this.manaCount - amount);

        // Update fill bar and text display
        this.setFill(this.manaCount / this.MAX_MANA, true);
        this.updateManaText();

        // Resume auto-fill if it was stopped and we're not at max
        if (this.manaCount < this.MAX_MANA && !this.autoFillTween) {
            this.startAutoFill();
        }

        return actualConsumed;
    }

    /**
     * Set mana count to a specific value (e.g. when granting mana from boosters).
     * Does not change autoFillProgress so recovery progress is preserved.
     * @param {number} value - New mana count (clamped to [0, MAX_MANA])
     */
    setManaCount(value) {
        this.manaCount = Math.max(0, Math.min(this.MAX_MANA, Math.floor(value)));
        this.setFill(this.manaCount / this.MAX_MANA, true);
        this.updateManaText();
    }

    setFill(percentage, animate = true) {
        const clampedPercentage = Math.max(0, Math.min(1, percentage));
        this.targetFill = clampedPercentage;

        if (!this.fillBarImage) {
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

    updateFillBar(percentage) {
        this.fillBarImage.setDisplaySize(percentage * 284, 24);
    }

    show() {
        this.fillBarImage.setVisible(true);
        this.emptyBarImage.setVisible(true);
        this.emptyDropletImage.setVisible(true);
        this.dropletImage.setVisible(true);
        this.manaText.setVisible(true);
    }

    hide() {
        this.fillBarImage.setVisible(false);
        this.emptyBarImage.setVisible(false);
        this.emptyDropletImage.setVisible(false);
        this.dropletImage.setVisible(false);
        this.manaText.setVisible(false);
    }

    onGamePaused() {
        if (this.autoFillTween) {
            this.autoFillTween.pause();
        }
    }
    onGameUnpaused() {
        if (this.autoFillTween) {
            this.autoFillTween.resume();
        }
    }

    updateDropletCrop(percentage) {
        if (!this.dropletImage) {
            return;
        }
        const clamped = Math.max(0, Math.min(1, percentage));
        const visibleHeight = Math.round(this.dropletSourceHeight * clamped);
        const cropY = this.dropletSourceHeight - visibleHeight; // start reveal from bottom
        if (visibleHeight <= 0) {
            this.dropletImage.setCrop(0, this.dropletSourceHeight, this.dropletSourceWidth, 0);
        } else {
            this.dropletImage.setCrop(0, cropY, this.dropletSourceWidth, visibleHeight);
        }
    }

    destroy() {
        this.stopAutoFill();

        // Remove event listeners
        if (this.onGamePaused) {
            eventBus.removeListener(events.game.gamePaused, this.onGamePaused);
            this.onGamePaused = null;
        }
        if (this.onGameUnpaused) {
            eventBus.removeListener(events.game.gameUnpaused, this.onGameUnpaused);
            this.onGameUnpaused = null;
        }

        this.scene.imageManager.destroyImage(this.fillBarImage);
        this.scene.imageManager.destroyImage(this.emptyBarImage);
        this.scene.imageManager.destroyImage(this.emptyDropletImage);
    }
}
