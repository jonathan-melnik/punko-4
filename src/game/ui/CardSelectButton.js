// -------------------------------------------------
// Card Select Button - Represents a selectable card button in the level up menu
// -------------------------------------------------

import { Card } from "./Card.js";
import { getCardData } from "../../config/card-data.js";

export class CardSelectButton {
    constructor(config) {
        this.scene = config.scene || null;
        this.x = config.x;
        this.y = config.y;
        this.text = config.text;
        this.description = config.description || "";
        this.cardId = config.cardId || null; // CardId value
        this.onPointerDown = config.onPointerDown || (() => {});
        this.depth = config.depth || 0;
        this.textDepth = config.textDepth || 1;
        this.textYOffset = config.textYOffset || -100; // Vertical offset for text relative to button
        this.descriptionTextOffsetX = config.descriptionTextOffsetX || -43; // Horizontal offset for description text relative to button
        this.descriptionYOffset = config.descriptionYOffset || 20; // Vertical offset for description relative to button
        this.cardYOffset = -35; // Vertical offset for card relative to button

        this.buttonImage = null;
        this.titleText = null;
        this.card = null;
        this.descriptionText = null;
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
     * Create the button UI elements
     */
    create() {
        // Create button image
        if (!this.buttonImage) {
            this.buttonImage = this.scene.imageManager.addImageWithConfig({
                assetKey: "CardSelectContainer",
                x: this.x,
                y: this.y,
                origin: { x: 0.5, y: 0.5 },
                depth: this.depth,
                scale: 0.6,
            });

            // Make button interactive
            if (this.buttonImage) {
                this.buttonImage.setInteractive({ useHandCursor: true });
                this.buttonImage.on("pointerdown", pointer => {
                    this.onPointerDown(pointer);
                });
            }
        } else {
            this.buttonImage.setVisible(true);
        }

        // Create card image
        if (this.cardId) {
            if (!this.card) {
                this.card = new Card({
                    scene: this.scene,
                    cardId: this.cardId,
                    x: this.x,
                    y: this.y + this.cardYOffset,
                    scale: 0.475,
                    depth: this.depth + 1,
                    showBorder: false,
                });
            } else {
                this.card.show();
            }
        }

        // Create button title text
        if (this.text) {
            if (!this.titleText) {
                this.titleText = this.scene.textManager.addText({
                    text: this.text,
                    x: this.x,
                    y: this.y + this.textYOffset,
                    fontSize: 10 * 2,
                    fill: "#ffffff",
                    align: "center",
                    strokeColor: "#000000",
                    strokeThickness: 6,
                    origin: { x: 0.5, y: 0.5 },
                    depth: this.textDepth,
                    scale: 0.5,
                });
            } else {
                this.titleText.setText(this.text);
                this.titleText.setVisible(true);
            }
        }

        // Create description text
        if (this.description) {
            if (!this.descriptionText) {
                this.descriptionText = this.scene.textManager.addText({
                    text: this.description,
                    x: this.x,
                    y: this.y + this.descriptionYOffset,
                    fontSize: 10 * 2,
                    fill: "#ffffff",
                    align: "left",
                    strokeColor: "#000000",
                    strokeThickness: 5,
                    origin: { x: 0, y: 0 },
                    depth: this.textDepth,
                    scale: 0.5,
                });
            } else {
                this.descriptionText.setText(this.description);
                this.descriptionText.setVisible(true);
            }
        }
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

        if (this.buttonImage) {
            this.buttonImage.setPosition(x, y);
        }
        if (this.card) {
            this.card.updatePosition(x, y + this.cardYOffset);
        }
        if (this.titleText) {
            this.titleText.setPosition(x, y + this.textYOffset);
        }
        if (this.descriptionText) {
            this.descriptionText.setPosition(x + this.descriptionTextOffsetX, y + this.descriptionYOffset);
        }
    }

    /**
     * Show the button
     */
    show() {
        if (this.buttonImage) {
            this.buttonImage.setVisible(true);
        }
        if (this.card) {
            this.card.show();
        }
        if (this.titleText) {
            this.titleText.setVisible(true);
        }
        if (this.descriptionText) {
            this.descriptionText.setVisible(true);
        }
    }

    /**
     * Hide the button
     */
    hide() {
        if (this.buttonImage) {
            this.buttonImage.setVisible(false);
        }
        if (this.card) {
            this.card.hide();
        }
        if (this.titleText) {
            this.titleText.setVisible(false);
        }
        if (this.descriptionText) {
            this.descriptionText.setVisible(false);
        }
    }

    /**
     * Destroy the button
     */
    destroy() {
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
        if (this.descriptionText) {
            this.descriptionText.destroy();
            this.descriptionText = null;
        }
    }
}
