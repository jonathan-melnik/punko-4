// -------------------------------------------------
// Card Select Button Small - Small card button for boosters menu selection
// -------------------------------------------------

import { Card } from "./Card.js";

export class CardSelectButtonSmall {
    constructor(config) {
        this.scene = config.scene || null;
        this.cardId = config.cardId || null; // CardId value
        this.starCount = config.starCount ?? 1; // Card level for star display (1-based)
        this.onPointerDown = config.onPointerDown || (() => {});
        this.scaleFactor = config.scaleFactor ?? 1;

        this.card = null;
        this.x = 0;
        this.y = 0;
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
     * Create the button UI elements
     */
    create(depth) {
        if (!this.card && this.cardId) {
            this.card = new Card({
                scene: this.scene,
                cardId: this.cardId,
                scale: 0.5375 * this.scaleFactor,
                depth: depth,
                showBorder: true,
                showStar: true,
                starCount: this.starCount,
            });

            // Make card interactive and set up event handlers
            this.card.setInteractive({ useHandCursor: true });
            const cardImage = this.card.getImage();

            if (cardImage) {
                // Handle pointer down - simple click
                cardImage.on("pointerdown", () => {
                    this.onPointerDown(pointer);
                });
            }
        }
    }

    /**
     * Show the button
     */
    show() {
        if (this.card) {
            this.card.show();
        }
    }

    /**
     * Update the button position
     */
    updatePosition(x, y) {
        this.x = x;
        this.y = y;
        if (this.card) {
            this.card.updatePosition(x, y);
        }
    }

    /**
     * Hide the button
     */
    hide() {
        if (this.card) {
            this.card.hide();
        }
    }

    /**
     * Destroy the button
     */
    destroy() {
        if (this.card) {
            this.card.destroy();
            this.card = null;
        }
    }
}
