// -------------------------------------------------
// Boosters Menu - Displays card selection before showing the card selector
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { CardSelectButtonSmall } from "./CardSelectButtonSmall.js";
import { CardSelectButton } from "./CardSelectButton.js";
import { BoostersMenuMode, CardId } from "../../config/enums.js";
import { versionsConfig } from "../../config/game-config.js";
import { cardData, getCardData, getCardManaCost } from "../../config/card-data.js";
import { eventBus, events } from "../eventBus.js";
import DarkOverlay from "../fx/DarkOverlay.js";

export class BoostersMenu {
    constructor(scene) {
        this.scene = scene;
        this.isVisible = false;

        // UI elements
        this.darkOverlay = null;
        this.labelImage = null;
        this.cardButtons = [];
        this.handPointer = null;
        this.handPointerTween = null;

        // Depth values
        this.overlayDepth = 1000;
        this.menuDepth = 1002; // +2 to ensure button border (depth-1) is above overlay

        // Promise resolver for card selection
        this.resolveSelection = null;

        // Track cards that have been acquired from boosters (persists even after use)
        this.acquiredCardIds = [];
    }

    /**
     * Show the boosters menu and wait for selection
     * @param {string[]} cardIds - Array of card IDs to show as options
     * @returns {Promise<string>} - Resolves with the selected card ID
     */
    show(cardIds = null) {
        if (this.isVisible) {
            return Promise.resolve(null);
        }

        this.isVisible = true;

        // Pause the game
        this.scene.isPaused = true;
        eventBus.emit(events.game.gamePaused);

        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        // Create or show dark overlay covering the entire screen
        if (!this.darkOverlay) {
            this.darkOverlay = new DarkOverlay(this.scene, {
                depth: this.overlayDepth,
                alpha: 0.7,
            });
            this.scene.imageManager.addImageObject(this.darkOverlay);
            this.darkOverlay.setVisible(true);
        } else {
            this.darkOverlay.setVisible(true);
        }

        const useBigButtons = versionsConfig.boostersMenu === BoostersMenuMode.bigCards;

        // Create or show ribbon image
        if (!this.labelImage) {
            this.labelImage = this.scene.imageManager.addImageWithConfig({
                assetKey: "SelectCardForDeckRibbon",
                x: centerX,
                y: useBigButtons ? centerY - 150 : centerY - 80,
                origin: { x: 0.5, y: 0.5 },
                depth: this.menuDepth,
                scale: 0.6,
            });
        } else {
            this.labelImage.setVisible(true);
        }

        // Build cards to show: order from cardIds when provided, else from cardData keys
        const idsToShow = cardIds ?? Object.keys(cardData);
        let cardsToShow = idsToShow
            .map(cardId => {
                const data = getCardData(cardId);
                if (!data) return null;
                return { id: cardId, text: data.name, description: data.description };
            })
            .filter(Boolean);

        // Remove cards that have already been acquired from boosters
        cardsToShow = cardsToShow.filter(card => !this.acquiredCardIds.includes(card.id));

        // Create card buttons
        this.createCardButtons(cardsToShow, centerX, centerY);

        if (versionsConfig.pointToCardInBoostersMenu && this.cardButtons.length > 0) {
            this.startHandPointer();
        }

        // Return promise that resolves when a card is selected
        return new Promise(resolve => {
            this.resolveSelection = resolve;
        });
    }

    /**
     * Create card buttons for selection
     */
    createCardButtons(cardsToShow, centerX, centerY) {
        // Destroy existing buttons first
        this.cardButtons.forEach(button => button.destroy());
        this.cardButtons = [];

        const useBigButtons = versionsConfig.boostersMenu === BoostersMenuMode.bigCards;

        // Create buttons
        if (useBigButtons) {
            const scaleFactor = cardsToShow.length === 3 ? 0.9 : 1;
            const gapBetweenButtons = cardsToShow.length === 3 ? 12 : 20;
            const buttonY = centerY;

            for (let i = 0; i < cardsToShow.length; i++) {
                const cardConfig = cardsToShow[i];
                const button = new CardSelectButton({
                    scene: this.scene,
                    text: cardConfig.text,
                    description: cardConfig.description || "",
                    cardId: cardConfig.id,
                    onPointerDown: () => this.selectCard(cardConfig.id),
                    depth: this.menuDepth,
                    textDepth: this.menuDepth + 1,
                    scaleFactor: scaleFactor,
                });
                this.cardButtons.push(button);
            }

            // Position buttons after creation to get accurate widths
            if (this.cardButtons.length > 0) {
                const buttonWidth = this.cardButtons[0].getWidth();
                const centerToCenterSpacing = buttonWidth + gapBetweenButtons;

                this.cardButtons.forEach((button, index) => {
                    const offset = (index - (this.cardButtons.length - 1) / 2) * centerToCenterSpacing;
                    button.updatePosition(centerX + offset, buttonY);
                    button.show();
                });
            }
        } else {
            const gapBetweenButtons = 20;
            const buttonY = centerY + 15;

            // Use CardSelectButtonSmall (small buttons)
            for (let i = 0; i < cardsToShow.length; i++) {
                const cardConfig = cardsToShow[i];
                const button = new CardSelectButtonSmall({
                    scene: this.scene,
                    cardId: cardConfig.id,
                    onPointerDown: () => this.selectCard(cardConfig.id),
                });
                button.create(this.menuDepth);
                this.cardButtons.push(button);
            }

            // Position buttons after creation to get accurate widths
            if (this.cardButtons.length > 0) {
                const buttonWidth = this.cardButtons[0].getWidth();
                const centerToCenterSpacing = buttonWidth + gapBetweenButtons;

                this.cardButtons.forEach((button, index) => {
                    const offset = (index - (this.cardButtons.length - 1) / 2) * centerToCenterSpacing;
                    button.updatePosition(centerX + offset, buttonY);
                    button.show();
                });
            }
        }
    }

    /**
     * Show hand pointer pointing at first card with up/down bobbing animation (when pointToCardInBoostersMenu is true)
     */
    startHandPointer() {
        if (this.cardButtons.length === 0) return;
        const firstCard = this.cardButtons[0];
        const offsetX = 40;
        const cardX = firstCard.x + offsetX;
        const cardY = firstCard.y + 115;

        this.handPointer = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/hand-pointer",
            x: cardX,
            y: cardY,
            origin: { x: 0.5, y: 0.5 },
            depth: this.menuDepth + 2,
            scale: 0.8,
        });
        if (!this.handPointer) return;

        this.handPointerTween = this.scene.tweens.add({
            targets: this.handPointer,
            y: cardY - 20,
            duration: 600,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut",
        });
    }

    /**
     * Clean up hand pointer (kill tween, destroy image)
     */
    cleanupHandPointer() {
        if (this.handPointer) {
            this.scene.tweens.killTweensOf(this.handPointer);
            this.scene.imageManager.destroyImage(this.handPointer);
            this.handPointer = null;
        }
        this.handPointerTween = null;
    }

    /**
     * Handle card selection. Consumes mana, emits cardUsed so companions/spells/towers react, then resolves.
     */
    selectCard(cardId) {
        // Track that this card has been acquired
        if (!this.acquiredCardIds.includes(cardId)) {
            this.acquiredCardIds.push(cardId);
        }

        const manaCost = getCardManaCost(cardId);
        const manaMeter = this.scene.uiManager?.manaMeter;
        if (manaMeter && manaMeter.manaCount < manaCost) {
            this.scene.errorMessageManager?.showInsufficientMana?.();
            return;
        }
        if (manaMeter) {
            manaMeter.consumeMana(manaCost);
        }

        // Hide the menu
        this.hide();

        // Resolve the promise with the selected card ID
        if (this.resolveSelection) {
            this.resolveSelection(cardId);
            this.resolveSelection = null;
        }

        eventBus.emit(events.boostersMenu.cardSelected, cardId);
        eventBus.emit(events.cardDragManager.cardUsed, cardId, null);
    }

    /**
     * Hide the boosters menu
     */
    hide() {
        if (!this.isVisible) {
            return;
        }

        this.isVisible = false;

        // Resume the game
        this.scene.isPaused = false;
        eventBus.emit(events.game.gameUnpaused);

        this.cleanupHandPointer();

        // Hide all elements
        if (this.darkOverlay) {
            this.darkOverlay.setVisible(false);
        }
        if (this.labelImage) {
            this.labelImage.setVisible(false);
        }

        // Hide all card buttons
        this.cardButtons.forEach(button => {
            button.hide();
        });
    }

    /**
     * Destroy the menu and clean up
     */
    destroy() {
        this.hide();
        this.cleanupHandPointer();

        // Clean up elements
        if (this.darkOverlay) {
            this.scene.imageManager.destroyImage(this.darkOverlay);
            this.darkOverlay = null;
        }
        if (this.labelImage) {
            this.scene.imageManager.destroyImage(this.labelImage);
            this.labelImage = null;
        }

        // Destroy all card buttons
        this.cardButtons.forEach(button => {
            button.destroy();
        });
        this.cardButtons = [];
    }
}
