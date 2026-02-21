// -------------------------------------------------
// Card Hand - Represents a card in the player's hand with drag support
// -------------------------------------------------

import { Card } from "./Card.js";
import { CardId, getCardCooldownMs, getCardManaCost } from "../../config/card-data.js";
import { versionsConfig } from "../../config/game-config.js";
import { eventBus, events } from "../eventBus.js";

export const CARD_SCALE = 0.5375;
export class CardHand {
    constructor(config) {
        this.cardId = config.cardId || null; // CardId value
        this.onPointerDown = config.onPointerDown || (() => {});
        this.scene = config.scene || null; // Reference to scene for accessing mana meter

        this.card = null;
        this.x = 0;
        this.y = 0;

        // Track if interactions are disabled
        this.interactionsEnabled = undefined; // initialize to undefined to pass the check in enableInteractions() on startup

        // Cooldown tracking
        this.cooldownStartTime = null; // Timestamp when cooldown started (null if not on cooldown)
        this.pauseStartTime = null; // Timestamp when pause started (for adjusting cooldown)
        this.cardUses = 0; // Count of card uses

        // Set up event listeners for pause/unpause events
        this.onGamePaused = () => {
            if (this.cooldownStartTime !== null) {
                this.pauseStartTime = Date.now();
            }
        };
        this.onGameUnpaused = () => {
            if (this.pauseStartTime !== null && this.cooldownStartTime !== null) {
                const pausedDuration = Date.now() - this.pauseStartTime;
                // Adjust cooldown start time by adding the paused duration
                // This effectively "freezes" the cooldown progress during pause
                this.cooldownStartTime += pausedDuration;
                this.pauseStartTime = null;
            }
        };
        eventBus.on(events.game.gamePaused, this.onGamePaused);
        eventBus.on(events.game.gameUnpaused, this.onGameUnpaused);
    }

    /**
     * Get the button's rendered width in design-space coordinates
     */
    getWidth() {
        if (this.card) {
            return this.card.getWidth();
        }
        return 0;
    }

    /**
     * Create the card UI elements
     */
    create(depth) {
        if (!this.card && this.cardId) {
            this.card = new Card({
                scene: this.scene,
                cardId: this.cardId,
                scale: CARD_SCALE,
                depth: depth,
                showBorder: true,
                showStar: true,
            });
            this.enableInteractions();
        }
    }

    /**
     * Show the card
     */
    show() {
        if (this.card) {
            this.card.show();
        }
    }

    /**
     * Update the card position
     */
    updatePosition(x, y) {
        this.x = x;
        this.y = y;
        if (this.card) {
            this.card.updatePosition(x, y);
        }
    }

    /**
     * Set the border tint color
     * @param {number} color - Tint color in hex format (e.g., 0x00ff00 for green)
     */
    setBorderTint(color) {
        if (this.card) {
            this.card.setBorderTint(color);
        }
    }

    useCard() {
        this.cardUses++;
        this.disableInteractions();
        this.clearBorderTint();
    }

    /**
     * Clear the border tint
     */
    clearBorderTint() {
        if (this.card) {
            this.card.clearBorderTint();
        }
    }

    /**
     * Disable interactions on this card (gray out, but keep tappable so error message can be shown)
     */
    disableInteractions() {
        if (this.interactionsEnabled === false) {
            return; // Already disabled
        }
        this.interactionsEnabled = false;

        if (this.card) {
            // Keep pointer handler so user can tap to see "On cooldown" / "Insufficient mana"
            this.card.setGrayscaleValue(1);
        }
    }

    /**
     * Check if card is usable (not on cooldown and has enough mana)
     * @returns {boolean} True if card can be used
     */
    isUsable() {
        // Check cooldown
        if (this.isOnCooldown()) {
            return false;
        }

        // Check mana availability
        if (this.scene) {
            const manaMeter = this.scene.uiManager?.manaMeter;
            if (manaMeter) {
                const manaCost = getCardManaCost(this.cardId);
                if (manaMeter.manaCount < manaCost) {
                    return false;
                }
            }
        }

        return true;
    }

    /**
     * Re-enable interactions on this card (only if usable)
     */
    enableInteractions() {
        // Check if card is usable before enabling
        if (!this.isUsable()) {
            return; // Not usable, don't enable
        }

        if (this.interactionsEnabled) {
            return; // Already enabled
        }
        this.interactionsEnabled = true;

        if (this.card) {
            const cardImage = this.card.getImage();
            if (cardImage) {
                // Re-enable interactive state
                this.card.setInteractive({ useHandCursor: true });

                // Re-attach event handlers (off first in case we kept listener when disabled)
                cardImage.off("pointerdown");
                cardImage.on("pointerdown", pointer => {
                    this.onPointerDown(pointer);
                });
            }
            this.card.setGrayscaleValue(0);
        }
    }

    /**
     * Hide the card
     */
    hide() {
        if (this.card) {
            this.card.hide();
        }
    }

    /**
     * Start cooldown for this card
     */
    startCooldown() {
        if (!versionsConfig.cardCooldown) {
            return;
        }

        this.cooldownStartTime = Date.now();
        this.pauseStartTime = null;

        // Set overlay to fully hidden (reveal progress = 0)
        if (this.card) {
            this.card.setOverlayRevealProgress(0.0);
        }
    }

    /**
     * Check if card is currently on cooldown
     * @returns {boolean} True if card is on cooldown
     */
    isOnCooldown() {
        return this.cooldownStartTime !== null;
    }

    /**
     * Get cooldown progress (0.0 to 1.0)
     * @returns {number} Progress from 0.0 (just started) to 1.0 (complete)
     */
    getCooldownProgress() {
        if (!this.isOnCooldown()) {
            return 1.0; // Not on cooldown, considered complete
        }

        const currentTime = Date.now();
        const elapsedTime = currentTime - this.cooldownStartTime;
        const cooldownMs = this.getCardCooldownMs(this.cardId);
        return Math.min(1.0, elapsedTime / cooldownMs);
    }

    getCardCooldownMs(cardId) {
        if (this.isFirstCooldown(cardId) && cardId === CardId.Archer && versionsConfig.values?.cards?.archer?.firstCooldownMs) {
            return versionsConfig.values?.cards?.archer?.firstCooldownMs;
        }
        return getCardCooldownMs(cardId);
    }

    isFirstCooldown(cardId) {
        return this.cardUses <= 1;
    }

    /**
     * Update cooldown - should be called from scene's update() method
     * @param {number} delta - Time delta in milliseconds (unused, but kept for consistency)
     */
    update(delta) {
        // Only update if cardCooldown is enabled and card is on cooldown
        if (!versionsConfig.cardCooldown || !this.isOnCooldown()) {
            return;
        }

        const revealProgress = this.getCooldownProgress();

        // Update overlay reveal progress
        if (this.card) {
            this.card.setOverlayRevealProgress(revealProgress);
        }

        // If cooldown is complete (revealProgress >= 1.0), clear cooldown
        if (revealProgress >= 1.0) {
            this.cooldownStartTime = null;
            this.pauseStartTime = null;
        }
    }

    /**
     * Clear cooldown for this card (makes it usable immediately).
     * Used by scripted events (e.g. removeCardCooldown).
     */
    clearCooldown() {
        this.cooldownStartTime = null;
        this.pauseStartTime = null;
        if (this.card) {
            this.card.setOverlayRevealProgress(1.0);
        }
        this.enableInteractions();
    }

    /**
     * Destroy the card
     */
    destroy() {
        // Remove event listeners
        if (this.onGamePaused) {
            eventBus.removeListener(events.game.gamePaused, this.onGamePaused);
            this.onGamePaused = null;
        }
        if (this.onGameUnpaused) {
            eventBus.removeListener(events.game.gameUnpaused, this.onGameUnpaused);
            this.onGameUnpaused = null;
        }

        if (this.card) {
            this.card.destroy();
            this.card = null;
        }
    }
}
