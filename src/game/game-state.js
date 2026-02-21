export class GameState {
    constructor() {
        this.TAP_GOAL = 3;
        this.tapCount = 0;
        this.isComplete = false;

        // Player level and XP tracking
        this.level = 1;
        this.currentXP = 0;
        this.baseXP = 50; // Base XP multiplier
        this.levelMultiplier = 1.5; // Multiplier for scaling XP requirements

        // Player health tracking
        this.health = 5;
        this.maxHealth = 5;
    }

    incrementTap() {
        if (this.isComplete) {
            return false;
        }
        this.tapCount += 1;
        return true;
    }

    getRemainingTaps() {
        return Math.max(this.TAP_GOAL - this.tapCount, 0);
    }

    checkWin() {
        return this.tapCount >= this.TAP_GOAL;
    }

    markComplete() {
        this.isComplete = true;
    }

    /**
     * Calculate the XP needed to reach the next level from a given level
     * @param {number} level - The level to calculate XP requirement for
     * @returns {number} XP needed to go from level to level+1
     */
    xpForNextLevel(level) {
        // Simple formula: baseXP * level * levelMultiplier
        // This means:
        // Level 1->2: 50 * 1 * 1.5 = 75 XP
        // Level 2->3: 50 * 2 * 1.5 = 150 XP
        // Level 3->4: 50 * 3 * 1.5 = 225 XP
        return Math.floor(this.baseXP * level * this.levelMultiplier);
    }

    /**
     * Add XP to the player
     * @param {number} amount - Amount of XP to add
     * @returns {boolean} True if player leveled up, false otherwise
     */
    addXP(amount) {
        if (this.isComplete) {
            return false;
        }

        this.currentXP += amount;
        const xpNeeded = this.xpForNextLevel(this.level);
        let leveledUp = false;

        // Check if we've gained enough XP to level up
        while (this.currentXP >= xpNeeded) {
            this.currentXP -= xpNeeded;
            this.level += 1;
            leveledUp = true;

            // Check if we can level up again with remaining XP
            const nextXPNeeded = this.xpForNextLevel(this.level);
            if (this.currentXP < nextXPNeeded) {
                break;
            }
        }

        return leveledUp;
    }

    /**
     * Get the current XP progress as a percentage (0.0 to 1.0)
     * @returns {number} Fill percentage for the level meter
     */
    getXPProgress() {
        const xpNeeded = this.xpForNextLevel(this.level);
        if (xpNeeded === 0) {
            return 1.0;
        }
        return Math.min(this.currentXP / xpNeeded, 1.0);
    }

    /**
     * Deal damage to the player
     * @param {number} amount - Amount of damage to deal
     * @returns {number} Remaining health after damage
     */
    takeDamage(amount) {
        this.health = Math.max(0, this.health - amount);
        return this.health;
    }

    /**
     * Get the current health as a percentage (0.0 to 1.0)
     * @returns {number} Health percentage for the health meter
     */
    getHealthPercentage() {
        if (this.maxHealth === 0) {
            return 0;
        }
        return Math.max(0, Math.min(1, this.health / this.maxHealth));
    }
}

export const gameState = new GameState();