// -------------------------------------------------
// Card Select Button - Represents a selectable card button in the level up menu
// -------------------------------------------------

import { Card } from "./Card.js";
import { getCardData } from "../../config/card-data.js";

export class CardSelectButtonSmall {
    constructor(config) {
        this.scene = config.scene || null;
        this.parentContainer = config.parentContainer || null;
        this.textParentContainer = config.textParentContainer || this.parentContainer;
        this.x = config.x;
        this.y = config.y;
        this.text = config.text;    // card name
        this.cardId = config.cardId || null; // CardId value
        this.starCount = config.starCount ?? 1; // Card level for star display (1-based)
        this.onPointerDown = config.onPointerDown || (() => { });
        this.depth = config.depth || 0;
        this.textDepth = config.textDepth || 1;
        this.scaleFactor = config.scaleFactor ?? 1;
        this.textYOffset = -62; // Vertical offset for text relative to button
        this.cardYOffset = 8; // Vertical offset for card relative to button
        this.baseButtonScale = 0.6 * this.scaleFactor;
        this.baseCardScale = 0.55 * this.scaleFactor;
        this.baseTitleScale = 0.5;
        this.scaleMultiplier = 1;

        this.buttonImage = null;
        this.titleText = null;
        this.card = null;
        this.detachedManaText = null;

        this.buttonImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "CardSelectContainerSmall",
            x: this.x,
            y: this.y,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth,
            scale: this.baseButtonScale,
        });

        // Make button interactive
        if (this.buttonImage) {
            this.buttonImage.setDepth(this.depth);
            this.buttonImage.setInteractive({ useHandCursor: true });
            this.buttonImage.on("pointerdown", pointer => {
                this.onPointerDown(pointer);
            });
            if (this.parentContainer) {
                this.parentContainer.add(this.buttonImage);
            }
        }

        // Create card image (stars = card level)
        this.card = new Card({
            scene: this.scene,
            cardId: this.cardId,
            scale: this.baseCardScale,
            depth: this.depth + 1,
            showBorder: false,
            showStar: true,
            starCount: this.starCount,
        });
        this.card.container.setDepth(this.depth + 1);
        if (this.parentContainer) {
            this.parentContainer.add(this.card.container);
        }
        if (this.card?.manaCostText && this.textParentContainer) {
            this.card.container.remove(this.card.manaCostText);
            this.card.manaCostText.setDepth(this.textDepth - 1);
            this.textParentContainer.add(this.card.manaCostText);
            this.detachedManaText = this.card.manaCostText;
        }

        // Create button title text
        this.titleText = this.scene.textManager.addText({
            text: this.text,
            fontSize: 13 * 2 * this.scaleFactor,
            fill: "#ffffff",
            align: "center",
            strokeColor: "#000000",
            strokeThickness: 6,
            origin: { x: 0.5, y: 0.5 },
            depth: this.textDepth,
            scale: this.baseTitleScale,
        });
        this.titleText.setDepth(this.textDepth);
        if (this.textParentContainer) {
            this.textParentContainer.add(this.titleText);
        }

        this.updatePosition(this.x, this.y);
    }

    /**
     * Apply a shared scale multiplier to all visual parts of this button.
     */
    setScaleMultiplier(multiplier = 1) {
        this.scaleMultiplier = multiplier;
        this.updatePosition(this.x, this.y);
    }

    /**
     * Get the button's rendered width in design-space coordinates
     */
    getWidth() {
        if (this.buttonImage) {
            return this.buttonImage.displayWidth;
        }
        return 0;
    }

    /**
     * Update the button configuration (description, text, cardId)
     */
    updateConfig(config) {
        let needsRecreate = false;
        const oldCardId = this.cardId;

        if (config.text !== undefined && config.text !== this.text) {
            this.text = config.text;
        }

        if (config.description !== undefined && config.description !== this.description) {
            this.description = config.description;
        }

        if (config.cardId !== undefined && config.cardId !== this.cardId) {
            this.cardId = config.cardId;
            needsRecreate = true;
            // When cardId changes, update text/description from card data if not provided
            const cardData = getCardData(this.cardId);
            if (cardData) {
                if (config.text === undefined) this.text = cardData.name;
                if (config.description === undefined) this.description = cardData.description || "";
            }
        }

        // Recreate card, title text, and description text if cardId changed
        if (needsRecreate) {
            // Destroy old card if it exists and cardId changed
            if (this.card && oldCardId !== this.cardId) {
                this.card.destroy();
                this.card = null;
            }

            // Destroy old title text if it exists and cardId changed
            if (this.titleText && oldCardId !== this.cardId) {
                this.titleText.destroy();
                this.titleText = null;
            }

            // Destroy old description text if it exists and cardId changed
            if (this.descriptionText && oldCardId !== this.cardId) {
                this.descriptionText.destroy();
                this.descriptionText = null;
            }

            // Recreate the elements
            this.create();

            // Update positions after recreating to ensure they use current x, y values
            this.updatePosition(this.x, this.y);
        }
    }

    /**
     * Update the button position
     */
    updatePosition(x, y) {
        this.x = x;
        this.y = y;
        const multiplier = this.scaleMultiplier;

        if (this.buttonImage) {
            this.buttonImage.setPosition(x, y);
            this.buttonImage.setScale(this.baseButtonScale * multiplier);
        }
        if (this.card) {
            this.card.updatePosition(x, y + this.cardYOffset * this.scaleFactor * multiplier);
            this.card.setScale(this.baseCardScale * multiplier);
        }
        if (this.titleText) {
            this.titleText.setPosition(x, y + this.textYOffset * this.scaleFactor * multiplier);
            this.titleText.setScale(this.baseTitleScale * multiplier);
        }
        if (this.detachedManaText) {
            const cardY = y + this.cardYOffset * this.scaleFactor * multiplier;
            this.detachedManaText.setPosition(x, cardY + 72 * this.baseCardScale * multiplier);
            this.detachedManaText.setScale(this.baseCardScale * multiplier);
        }
    }

    /**
     * Show the button
     */
    show() {
        if (this.buttonImage) this.buttonImage.setVisible(true);
        if (this.card?.container) this.card.container.setVisible(true);
        if (this.detachedManaText) this.detachedManaText.setVisible(true);
        if (this.titleText) this.titleText.setVisible(true);
    }

    /**
     * Hide the button
     */
    hide() {
        if (this.buttonImage) this.buttonImage.setVisible(false);
        if (this.card?.container) this.card.container.setVisible(false);
        if (this.detachedManaText) this.detachedManaText.setVisible(false);
        if (this.titleText) this.titleText.setVisible(false);
    }

    /**
     * Destroy the button
     */
    destroy() {
        if (this.buttonImage) {
            this.scene.imageManager.destroyImage(this.buttonImage);
            this.buttonImage = null;
        }
        if (this.detachedManaText) {
            this.detachedManaText.destroy();
            this.detachedManaText = null;
        }
        if (this.card) {
            this.card.manaCostText = null;
            this.card.destroy();
            this.card = null;
        }
        if (this.titleText) {
            this.titleText.destroy();
            this.titleText = null;
        }
    }
}
