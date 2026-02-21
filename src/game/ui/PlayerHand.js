// -------------------------------------------------
// Player Hand - Displays the player's card hand UI
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { openStoreLink } from "../../utils/browser-utils.js";
import * as sessionState from "../../utils/session-state.js";
import { CardHand } from "./CardHand.js";
import { getCardData, CardId, SpellCardIds, TowerCardIds } from "../../config/card-data.js";
import { versionsConfig } from "../../config/game-config.js";
import { eventBus, events } from "../eventBus.js";

export class PlayerHand {
    constructor(scene) {
        this.scene = scene;
        this.isVisible = false;

        // UI elements
        this.ribbonLabel = null;
        this.labelText = null;
        this.cardButtons = [];

        // Depth values
        this.overlayDepth = 12;
        this.menuDepth = 13;

        this.cardIds = [];

        // Track which card is currently selected (card ID)
        this.selectedCardId = null;

        // Track cards that have been used (consumed) - these should not appear again
        this.usedCardIds = [];
    }

    addCard(cardId) {
        if (this.cardIds.includes(cardId)) {
            return;
        }

        // Check if this card replaces another card
        const cardData = getCardData(cardId);
        if (cardData && cardData.replaces) {
            const replacedCardId = cardData.replaces;
            // Remove the replaced card from the hand
            const replacedCardIndex = this.cardIds.indexOf(replacedCardId);
            if (replacedCardIndex !== -1) {
                this.cardIds.splice(replacedCardIndex, 1);
            }
            // Destroy the old card button so the new card gets a fresh button
            const oldButton = this.getCardWithId(replacedCardId);
            if (oldButton) {
                oldButton.destroy();
                this.cardButtons = this.cardButtons.filter(btn => btn !== oldButton);
            }
        }

        this.cardIds.push(cardId);
        eventBus.emit(events.playerHand.cardAdded, cardId);
    }

    /**
     * Set the active cards by their IDs
     * @param {string[]} cardIds - Array of card IDs (CardId values)
     */
    setCards(cardIds) {
        // Remove all cards from hand
        this.cardIds = [];
        this.cardButtons.forEach(btn => btn.destroy());
        this.cardButtons = [];

        // Add each card via addCard (filter to active when not keepUsedCardsInHand)
        this.filterToActiveCardIds(cardIds).forEach(cardId => this.addCard(cardId));
    }

    /**
     * Filter a card ID array to only include "active" cards (excluding used when not keepUsedCardsInHand)
     * @param {string[]} cardIdArray - Array of card IDs
     * @returns {string[]} Filtered array
     */
    filterToActiveCardIds(cardIdArray) {
        if (versionsConfig.keepUsedCardsInHand) {
            return cardIdArray;
        }
        return cardIdArray.filter(cardId => !this.usedCardIds.includes(cardId));
    }

    /**
     * Get the active card IDs (cards that should be displayed)
     * @returns {string[]} Array of active card IDs
     */
    getActiveCardIds() {
        return this.filterToActiveCardIds(this.cardIds);
    }

    /**
     * Create an onPointerDown callback for a card
     * @param {string} cardId - The card ID
     * @returns {Function} Callback function
     */
    createCardCallback(cardId) {
        return pointer => {
            if (versionsConfig.cardsThatOpenStoreLink?.includes(cardId)) {
                if (!sessionState.hasOpenedStoreFromCard()) {
                    sessionState.setOpenedStoreFromCard();
                    openStoreLink();
                    return;
                }
                // Already opened store from a card this session; play the card normally
            }
            this.selectCard(cardId);
            if (this.scene.cardDragManager) {
                this.scene.cardDragManager.startCardDrag(cardId, pointer);
            }
        };
    }

    /**
     * Create buttons based on active card IDs
     * Buttons are created hidden and will be shown when show() is called
     * Only creates buttons that don't already exist in cardButtons
     */
    createButtons() {
        const activeCardIds = this.getActiveCardIds();
        if (activeCardIds.length === 0) {
            return;
        }

        // Create buttons (only if they don't already exist)
        for (const cardId of activeCardIds) {
            // Check if button already exists for this card
            const existingButton = this.getCardWithId(cardId);
            if (existingButton) {
                // Button already exists, skip creation
                continue;
            }

            const button = new CardHand({
                cardId: cardId,
                onPointerDown: this.createCardCallback(cardId),
                scene: this.scene,
            });
            button.create(this.menuDepth);
            if (!this.isVisible) {
                button.hide();
            }
            this.cardButtons.push(button);

            this.applyUsedCardState(button, cardId);
        }

        // Set border tint for selected card
        if (this.selectedCardId) {
            const selectedButton = this.getCardWithId(this.selectedCardId);
            if (selectedButton) {
                selectedButton.setBorderTint(0x00ff00);
            }
        }
    }

    show() {
        if (!this.isVisible) {
            this.isVisible = true;
        }

        // Always create buttons for any new cards (even if already visible)
        this.createButtons();

        // Update positions in case screen size changed since setCards was called
        // Also update positions when new cards are added while already visible
        const centerX = screenUtils.getDesignCenterX();
        const bottomY = screenUtils.getDesignHeight();
        const buttonY = bottomY - 128;
        const gapBetweenButtons = 20;

        const activeCardIds = this.getActiveCardIds();
        if (activeCardIds.length > 0) {
            const buttonWidth = this.cardButtons[0].getWidth();
            const centerToCenterSpacing = buttonWidth + gapBetweenButtons;

            // Update positions and make buttons visible
            activeCardIds.forEach((cardId, cardIndex) => {
                const button = this.getCardWithId(cardId);
                if (button) {
                    const offset = (cardIndex - (activeCardIds.length - 1) / 2) * centerToCenterSpacing;
                    button.updatePosition(centerX + offset, buttonY);
                    button.show(); // Make the button visible (or keep it visible)

                    this.applyUsedCardState(button, cardId);
                    if (!versionsConfig.keepUsedCardsInHand || !this.usedCardIds.includes(cardId)) {
                        // Set border tint if this card is selected
                        if (this.selectedCardId === cardId) {
                            button.setBorderTint(0x00ff00);
                        } else {
                            button.clearBorderTint();
                        }
                    }
                }
            });
        }
    }

    /**
     * Hide the level up menu
     */
    hide() {
        // log stack
        if (!this.isVisible) {
            return; // Already hidden
        }

        this.isVisible = false;

        // Resume the game
        this.scene.isPaused = false;

        // Hide all card buttons
        this.cardButtons.forEach(button => {
            button.hide();
        });
    }

    useCard(id) {
        // Track that this card has been used
        if (!this.usedCardIds.includes(id)) {
            this.usedCardIds.push(id);
        }

        // Check if card is in hand
        if (!this.cardIds.includes(id)) {
            return; // Card not found, nothing to do
        }

        const cardButton = this.getCardWithId(id);
        if (versionsConfig.keepUsedCardsInHand) {
            if (cardButton) {
                cardButton.useCard();
                if (versionsConfig.cardCooldown) {
                    cardButton.startCooldown();
                }
            }
        } else {
            if (cardButton) {
                cardButton.hide();
                cardButton.useCard();
            }
            this.hide();
        }
        if (this.selectedCardId === id) {
            this.selectedCardId = null;
        }
    }

    /**
     * Clear cooldown for a card so it becomes usable immediately.
     * Used by scripted events (e.g. removeCardCooldown).
     * @param {string} cardId - The card ID (CardId value)
     */
    clearCardCooldown(cardId) {
        const cardButton = this.getCardWithId(cardId);
        if (cardButton && versionsConfig.cardCooldown) {
            cardButton.clearCooldown();
        }
    }

    /**
     * Update card states based on usability (cooldown and mana)
     * Should be called from scene's update() method
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        // Update each card's cooldown and state
        this.cardButtons.forEach(button => {
            // Update cooldown if card is on cooldown (only if cooldown feature is enabled)
            if (versionsConfig.cardCooldown && button.isOnCooldown()) {
                button.update(delta);

                // If cooldown is complete, remove from used cards list
                if (!button.isOnCooldown()) {
                    const usedIndex = this.usedCardIds.indexOf(button.cardId);
                    if (usedIndex !== -1) {
                        this.usedCardIds.splice(usedIndex, 1);
                    }
                }
            }

            // Update card state based on usability (cooldown and mana)
            const activeCardIds = this.getActiveCardIds();
            if (activeCardIds.includes(button.cardId)) {
                if (button.isUsable()) {
                    button.enableInteractions();
                } else {
                    button.disableInteractions();
                }
            }
        });
    }

    /**
     * Clear the selected card state
     */
    clearSelectedCard() {
        this.selectedCardId = null;
    }

    getCardWithId(id) {
        return this.cardButtons.find(button => button.cardId === id);
    }

    /**
     * Apply used-card state to a button (cooldown overlay + disable interactions)
     * @param {CardHand} button - The card button
     * @param {string} cardId - The card ID
     */
    applyUsedCardState(button, cardId) {
        if (!versionsConfig.keepUsedCardsInHand || !this.usedCardIds.includes(cardId)) {
            return;
        }
        if (versionsConfig.cardCooldown && button.isOnCooldown()) {
            const revealProgress = button.getCooldownProgress();
            if (button.card) {
                button.card.setOverlayRevealProgress(revealProgress);
            }
        }
        button.disableInteractions();
    }

    selectCard(id) {
        this.selectedCardId = id;
        this.getCardWithId(id).setBorderTint(0x00ff00);
    }

    /**
     * Destroy the menu and clean up
     */
    destroy() {
        this.hide();

        // Destroy all card buttons
        this.cardButtons.forEach(button => {
            button.destroy();
        });
        this.cardButtons = [];
    }
}
