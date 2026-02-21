// -------------------------------------------------
// LevelMeter - Level meter with yellow/gold fill bar
// -------------------------------------------------

import { Meter } from "./Meter.js";

export class LevelMeter extends Meter {
    constructor(scene, x, y, depth = 10) {
        super(scene, {
            baseAssetKey: "ui/level-meter",
            x: x,
            y: y,
            origin: { x: 0.5, y: 0.5 },
            depth: depth,
            scale: 0.32,
            fillColor: 0x1af2ff, // Blue
            fillDirection: "left-to-right",
            fillStartOffset: 108,
        });
        this.level = 1;
        this.levelText = null;
        this.currentXP = 0;
        this.xpForNextLevel = 0;
    }

    create() {
        super.create();

        // Create level text
        this.levelText = this.scene.textManager.addText({
            text: this.level.toString(),
            x: this.x - 106,
            y: this.y,
            fontSize: "36px",
            fill: "#ffffff",
            fontFamily: "'Lilita One', Arial, sans-serif",
            align: "center",
            origin: { x: 0.5, y: 0.5 },
            depth: (this.depth || 10) + 0.3,
        });
    }

    /**
     * Update the level meter from XP values
     * @param {number} currentXP - Current XP in the current level
     * @param {number} xpForNextLevel - XP needed to reach next level
     * @param {number} newLevel - The new level (if level changed)
     * @param {boolean} animate - Whether to animate the change (default: true)
     * @returns {boolean} True if level changed
     */
    updateFromXP(currentXP, xpForNextLevel, newLevel = null, animate = true) {
        const previousLevel = this.level;
        const previousFill = this.targetFill || this.currentFill;

        // Calculate fill percentage before level change
        const fillPercentage = xpForNextLevel > 0 ? Math.min(currentXP / xpForNextLevel, 1.0) : 1.0;

        // Check if we're crossing from < 1.0 to >= 1.0 (leveling up)
        const isLevelingUp = previousFill < 1.0 && fillPercentage >= 1.0;

        // Update level if provided (this happens when leveling up)
        if (newLevel !== null && newLevel !== this.level) {
            this.level = newLevel;
            this.updateLevelText();
        }

        // Store XP values
        this.currentXP = currentXP;
        this.xpForNextLevel = xpForNextLevel;

        if (isLevelingUp) {
            // Level up animation: fill to 1.0, then reset to new fill percentage
            super.setFill(1.0, animate);

            // Reset to new fill percentage after the fill animation completes
            if (animate) {
                // Wait for the tween to complete (400ms matches Meter's tween duration), then reset
                this.scene.time.delayedCall(400, () => {
                    // After level up, currentXP should be less than xpForNextLevel
                    // Calculate the new fill percentage with the updated values
                    const newFillPercentage = xpForNextLevel > 0 ? Math.min(currentXP / xpForNextLevel, 1.0) : 0;
                    super.setFill(newFillPercentage, false);
                });
            } else {
                // Reset immediately
                const newFillPercentage = xpForNextLevel > 0 ? Math.min(currentXP / xpForNextLevel, 1.0) : 0;
                super.setFill(newFillPercentage, false);
            }
            return true; // Level changed
        } else {
            // Normal fill update
            super.setFill(fillPercentage, animate);
            return previousLevel !== this.level; // Return true if level changed
        }
    }

    /**
     * Add XP and update the meter
     * @param {number} xpAmount - Amount of XP to add
     * @param {number} xpForNextLevel - XP needed to reach next level
     * @param {number} newLevel - The new level (if level changed)
     * @param {boolean} animate - Whether to animate the change (default: true)
     * @returns {boolean} True if level changed
     */
    addXP(xpAmount, xpForNextLevel, newLevel = null, animate = true) {
        // This method is kept for compatibility, but updateFromXP is preferred
        // The XP addition should be handled by GameState, then we update the meter
        return this.updateFromXP(this.currentXP + xpAmount, xpForNextLevel, newLevel, animate);
    }

    /**
     * Set the fill percentage (0.0 to 1.0)
     * When fill reaches 1.0, increment level and reset fill to 0
     * @param {number} percentage - Fill percentage from 0.0 to 1.0
     * @param {boolean} animate - Whether to animate the change (default: true)
     */
    setFill(percentage, animate = true) {
        const clampedPercentage = Math.max(0, Math.min(1, percentage));
        const previousTargetFill = this.targetFill || this.currentFill;

        // Check if we're crossing from < 1.0 to >= 1.0
        if (previousTargetFill < 1.0 && clampedPercentage >= 1.0) {
            // Level up!
            this.level += 1;
            this.updateLevelText();

            // Set fill to 1.0 first, then reset to 0 after a brief moment
            super.setFill(1.0, animate);

            // Reset to 0 after the fill animation completes (or immediately if no animation)
            if (animate) {
                // Wait for the tween to complete (400ms matches Meter's tween duration), then reset
                this.scene.time.delayedCall(400, () => {
                    super.setFill(0, false);
                });
            } else {
                // Reset immediately
                super.setFill(0, false);
            }
        } else {
            // Normal fill update
            super.setFill(clampedPercentage, animate);
        }
    }

    /**
     * Update the level text display
     */
    updateLevelText() {
        if (this.levelText) {
            this.levelText.setText(this.level.toString());
        }
    }

    destroy() {
        super.destroy();
        if (this.levelText) {
            this.levelText.destroy();
            this.levelText = null;
        }
    }
}
