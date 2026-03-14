import { getMaxCardLevel, CardId } from "../config/card-data.js";

export class GameState {
    constructor() {
        this.TAP_GOAL = 3;
        this.tapCount = 0;
        this.isComplete = false;

        // Player level and XP tracking
        this.level = 1;
        this.currentXP = 0;
        this.baseXP = 50; // Base XP multiplier
        this.levelMultiplier = 1.3; // Multiplier for scaling XP requirements

        // Player health tracking
        this.health = 5;
        this.maxHealth = 5;

        // Booster inventory: cards the player has chosen.
        // Punko is always available in gameplay, so treat him as owned from start.
        this.inventoryCardIds = [CardId.Punko];
        /** @type {Object<string, number>} cardId -> level (1-based) */
        this.cardLevels = { [CardId.Punko]: 1 };
        this.punkoAbilities = {
            piercing: false,
            damageBonusPct: 0,
            attackSpeedBonusPct: 0,
            parallelShots: 1,
        };
        this.pendingPunkoOffer = null;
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

    /**
     * Get level for a card (for cards in inventory). Returns 1 if not set.
     * @param {string} cardId - The card ID
     * @returns {number} Card level (1-based)
     */
    getCardLevel(cardId) {
        return this.cardLevels[cardId] ?? 1;
    }

    getNextCardLevel(cardId) {
        return this.cardLevels[cardId] ? this.cardLevels[cardId] + 1 : 1;
    }

    /**
     * Add a card to inventory if not already present.
     * @param {string} cardId - The card ID
     * @returns {boolean} True if added
     */
    addCardToInventory(cardId) {
        if (this.inventoryCardIds.includes(cardId)) return false;
        this.inventoryCardIds.push(cardId);
        this.cardLevels[cardId] = 1;
        return true;
    }

    /**
     * Level up a card in inventory if not at max level.
     * @param {string} cardId - The card ID
     * @returns {boolean} True if leveled up
     */
    levelUpCard(cardId) {
        if (!this.inventoryCardIds.includes(cardId)) return false;
        const maxLevel = getMaxCardLevel(cardId);
        if (maxLevel === 0) return false;
        const current = this.getCardLevel(cardId);
        if (current >= maxLevel) return false;
        this.cardLevels[cardId] = current + 1;
        return true;
    }

    /**
     * Whether a card is at its max level.
     * @param {string} cardId - The card ID
     * @returns {boolean}
     */
    isCardAtMaxLevel(cardId) {
        const maxLevel = getMaxCardLevel(cardId);
        if (maxLevel === 0) return true;
        return this.getCardLevel(cardId) >= maxLevel;
    }

    getPunkoAbilities() {
        return { ...this.punkoAbilities };
    }

    createPunkoOfferFromTier(starCount) {
        const maxTier = Math.max(1, Math.min(5, starCount));
        const offersByTier = {
            1: [
                { damageBonusPct: 20 },
                { attackSpeedBonusPct: 25 },
                { piercing: true },
                { parallelShots: 2 },
            ],
            2: [
                { damageBonusPct: 40 },
                { attackSpeedBonusPct: 50 },
                { damageBonusPct: 20, attackSpeedBonusPct: 25 },
                { piercing: true, damageBonusPct: 20 },
                { piercing: true, attackSpeedBonusPct: 25 },
                { parallelShots: 2, damageBonusPct: 20 },
                { parallelShots: 2, attackSpeedBonusPct: 25 },
            ],
            3: [
                { damageBonusPct: 60 },
                { attackSpeedBonusPct: 75 },
                { damageBonusPct: 40, attackSpeedBonusPct: 50 },
                { piercing: true, damageBonusPct: 40 },
                { piercing: true, attackSpeedBonusPct: 50 },
                { parallelShots: 3, damageBonusPct: 20 },
                { parallelShots: 3, attackSpeedBonusPct: 25 },
                { piercing: true, parallelShots: 2, damageBonusPct: 20 },
            ],
            4: [
                { damageBonusPct: 80, attackSpeedBonusPct: 75 },
                { piercing: true, damageBonusPct: 60, attackSpeedBonusPct: 50 },
                { parallelShots: 3, damageBonusPct: 60, attackSpeedBonusPct: 50 },
                { piercing: true, parallelShots: 3, damageBonusPct: 40 },
                { piercing: true, parallelShots: 3, attackSpeedBonusPct: 50 },
            ],
            5: [
                { piercing: true, parallelShots: 3, damageBonusPct: 100, attackSpeedBonusPct: 100 },
                { piercing: true, parallelShots: 3, damageBonusPct: 120, attackSpeedBonusPct: 75 },
                { piercing: true, parallelShots: 3, damageBonusPct: 80, attackSpeedBonusPct: 125 },
            ],
        };
        const tierOffers = offersByTier[maxTier];
        const randomIndex = Math.floor(Math.random() * tierOffers.length);
        const picked = tierOffers[randomIndex];
        return {
            starCount: maxTier,
            piercing: picked.piercing === true,
            damageBonusPct: picked.damageBonusPct ?? 0,
            attackSpeedBonusPct: picked.attackSpeedBonusPct ?? 0,
            parallelShots: picked.parallelShots ?? null,
        };
    }

    getPunkoOffer(starCount, forceNew = false) {
        if (!forceNew && this.pendingPunkoOffer?.starCount === starCount) {
            return this.pendingPunkoOffer;
        }
        this.pendingPunkoOffer = this.createPunkoOfferFromTier(starCount);
        return this.pendingPunkoOffer;
    }

    consumePunkoOffer(starCount) {
        const offer = this.pendingPunkoOffer?.starCount === starCount
            ? this.pendingPunkoOffer
            : this.createPunkoOfferFromTier(starCount);
        this.pendingPunkoOffer = null;
        return offer;
    }

    applyPunkoOffer(offer) {
        if (!offer) return;
        if (offer.piercing) {
            this.punkoAbilities.piercing = true;
        }
        if (offer.damageBonusPct) {
            this.punkoAbilities.damageBonusPct += offer.damageBonusPct;
        }
        if (offer.attackSpeedBonusPct) {
            this.punkoAbilities.attackSpeedBonusPct += offer.attackSpeedBonusPct;
        }
        if (offer.parallelShots) {
            this.punkoAbilities.parallelShots = Math.max(this.punkoAbilities.parallelShots, offer.parallelShots);
        }
    }

    formatPunkoOfferDescription(offer) {
        if (!offer) return "SHOOTS ARROWS";
        const lines = [];
        if (offer.piercing) {
            lines.push("PIERCING");
        }
        if (offer.damageBonusPct) {
            lines.push(`DAMAGE +${offer.damageBonusPct}%`);
        }
        if (offer.attackSpeedBonusPct) {
            lines.push(`ATTACK SPEED +${offer.attackSpeedBonusPct}%`);
        }
        if (offer.parallelShots && offer.parallelShots > 1) {
            lines.push(`${offer.parallelShots} PARALLEL SHOTS`);
        }
        if (lines.length === 0) {
            return "SHOOTS ARROWS";
        }
        return lines.join("\n");
    }
}

export const gameState = new GameState();