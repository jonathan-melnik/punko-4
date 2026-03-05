// -------------------------------------------------
// Card Select Button - Represents a selectable card button in the level up menu
// -------------------------------------------------

import { Card } from "./Card.js";
import { getCardData } from "../../config/card-data.js";

export class CardSelectButtonSmall {
    constructor(config) {
        this.scene = config.scene || null;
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
        this.container = this.scene.add.container(this.x, this.y);
        this.container.setDepth(this.depth);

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
            this.buttonImage.setInteractive({ useHandCursor: true });
            this.buttonImage.on("pointerdown", pointer => {
                this.onPointerDown(pointer);
            });
            this.container.add(this.buttonImage);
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
        this.container.add(this.card.container);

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
        this.container.add(this.titleText);

        this.updatePosition(this.x, this.y);
    }

    /**
     * Apply a shared scale multiplier to all visual parts of this button.
     */
    setScaleMultiplier(multiplier = 1) {
        this.scaleMultiplier = multiplier;
        if (this.container) {
            this.container.setScale(multiplier);
        }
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

        if (this.container) {
            this.container.setPosition(x, y);
        }
        if (this.buttonImage) {
            this.buttonImage.setPosition(0, 0);
        }
        if (this.card) {
            this.card.updatePosition(0, this.cardYOffset * this.scaleFactor);
        }
        if (this.titleText) {
            this.titleText.setPosition(0, this.textYOffset * this.scaleFactor);
        }
    }

    /**
     * Show the button
     */
    show() {
        if (this.container) {
            this.container.setVisible(true);
        }
    }

    /**
     * Hide the button
     */
    hide() {
        if (this.container) {
            this.container.setVisible(false);
        }
    }

    /**
     * Destroy the button
     */
    destroy() {
        if (this.container) {
            this.container.removeAll(false);
        }
        if (this.buttonImage) {
            this.scene.imageManager.destroyImage(this.buttonImage);
            this.buttonImage = null;
        }
        if (this.card) {
            this.card.destroy();
            this.card = null;
        }
        if (this.titleText) {
            this.titleText.destroy();
            this.titleText = null;
        }
        if (this.container) {
            this.container.destroy();
            this.container = null;
        }
    }
}
