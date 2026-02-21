// -------------------------------------------------
// Card - Reusable card visual component
// -------------------------------------------------

import { getCardData } from "../../config/card-data.js";

export class Card {
    constructor(config) {
        this.scene = config.scene || null;
        this.cardId = config.cardId || null;
        this.x = config.x || 0;
        this.y = config.y || 0;
        this.scale = config.scale || 1;
        this.depth = config.depth || 0;
        this.showBorder = config.showBorder !== undefined ? config.showBorder : false;
        this.showStar = config.showStar !== undefined ? config.showStar : true;
        this.isUI = config.isUI !== undefined ? config.isUI : false;
        this.cooldownProgress = 0.0; // 0.0 = fully hidden, 1.0 = fully revealed
        this.cardImageKey = null;
        this.cardImage = null;
        this.borderImage = null;
        this.starImage = null;
        this.manaDropletImage = null;
        this.cooldownOverlayImage = null; // for disabled cards because of cooldown
        this.grayscaleCardImage = null;
        this.grayscaleManaDropletImage = null;
        this.grayscaleStarImage = null;
        this.manaCostText = null;
        this.grayscaleValue = 0;

        if (!this.cardId) {
            throw new Error("Card ID is required");
        }
        const cardData = getCardData(this.cardId);
        if (!cardData) {
            throw new Error(`Card data not found for cardId: ${this.cardId}`);
        }
        this.cardImageKey = cardData.assetKey;

        // Create border image behind the card (if enabled)
        this.borderImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "card-white-border",
            isUI: this.isUI,
            depth: this.depth,
        });

        if (this.borderImage) {
            this.borderImage.setVisible(this.showBorder);
        }

        // Create card image
        this.cardImage = this.scene.imageManager.addImageWithConfig({
            assetKey: this.cardImageKey,
            depth: this.depth,
            isUI: this.isUI,
        });

        this.grayscaleCardImage = this.scene.imageManager.addImageWithConfig({
            assetKey: this.cardImageKey + "-gray",
            depth: this.depth,
            isUI: this.isUI,
        });

        // Create star image on top of the card (if enabled)
        this.starImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "card-star",
            isUI: this.isUI,
        });
        this.grayscaleStarImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "card-star-gray",
            isUI: this.isUI,
            depth: this.depth,
        });
        if (this.starImage) {
            this.starImage.setVisible(this.showStar);
        }
        if (this.grayscaleStarImage) {
            this.grayscaleStarImage.setVisible(this.showStar);
        }

        // Create card overlay below the mana droplet
        // Use top-center origin so crop reveals from bottom (new pixels appear at bottom)
        this.cooldownOverlayImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "card-overlay",
            isUI: this.isUI,
            alpha: 0.5,
            origin: { x: 0.5, y: 0.0 },
            depth: this.depth,
        });
        // Use setTintFill to replace the color entirely (not multiply)
        if (this.cooldownOverlayImage) {
            this.cooldownOverlayImage.setTintFill(0x000000);
            // Initialize crop for bottom-to-top reveal
            this.updateOverlayCrop();
        }

        // Create mana droplet sprite before the mana cost text
        if (cardData.manaCost !== undefined) {
            this.manaDropletImage = this.scene.imageManager.addImageWithConfig({
                assetKey: "mana-droplet",
                isUI: this.isUI,
                depth: this.depth,
            });
            this.grayscaleManaDropletImage = this.scene.imageManager.addImageWithConfig({
                assetKey: "mana-droplet-gray",
                isUI: this.isUI,
                depth: this.depth,
            });
        }

        // Create mana cost text on top of the card
        if (cardData.manaCost !== undefined) {
            this.manaCostText = this.scene.textManager.addText({
                text: cardData.manaCost.toString(),
                fontSize: Math.round(40 * this.scale * 2 * 0.8),
                fill: "#ffffff",
                align: "center",
                strokeColor: "#000000",
                strokeThickness: 6,
                scale: 0.5, // I had to scale up the fontSize and scale down the scale because of zoom(when I fix zoom I can remove this)
                depth: this.depth,
                isUI: this.isUI,
            });
        }

        this.setGrayscaleValue(0);
        this.setScale(this.scale);
    }

    setScale(scale) {
        this.scale = scale;
        this.borderImage.setScale(scale * 1.6);
        this.cooldownOverlayImage.setScale(scale * 1.6);
        this.cardImage.setScale(scale);
        this.starImage.setScale(scale * 0.8);
        this.manaDropletImage.setScale(scale * 0.55);
        this.grayscaleCardImage.setScale(scale);
        this.grayscaleManaDropletImage.setScale(scale * 0.55);
        this.grayscaleStarImage.setScale(scale * 0.8);
        this.manaCostText.setScale(scale);
    }

    /**
     * Get the card's rendered width in design-space coordinates
     */
    getWidth() {
        if (this.cardImage) {
            return this.cardImage.displayWidth;
        }
        return 0;
    }

    /**
     * Get the underlying card image for interaction setup
     */
    getImage() {
        return this.cardImage;
    }

    getAllImages() {
        const images = [];
        if (this.borderImage) {
            images.push(this.borderImage);
        }
        if (this.cooldownOverlayImage) {
            images.push(this.cooldownOverlayImage);
        }
        if (this.cardImage) images.push(this.cardImage);
        if (this.starImage) images.push(this.starImage);
        if (this.manaDropletImage) images.push(this.manaDropletImage);
        if (this.grayscaleCardImage) images.push(this.grayscaleCardImage);
        if (this.grayscaleManaDropletImage) images.push(this.grayscaleManaDropletImage);
        if (this.grayscaleStarImage) images.push(this.grayscaleStarImage);
        return images;
    }

    getActiveImages() {
        const images = [];
        if (this.borderImage) {
            images.push(this.borderImage);
        }
        if (this.cooldownOverlayImage && this.cooldownProgress > 0) {
            images.push(this.cooldownOverlayImage);
        }
        if (this.cardImage) {
            images.push(this.cardImage);
        }
        if (this.starImage) {
            images.push(this.starImage);
        }
        if (this.manaDropletImage) {
            images.push(this.manaDropletImage);
        }
        if (this.grayscaleCardImage && this.grayscaleValue > 0) {
            images.push(this.grayscaleCardImage);
        }
        if (this.grayscaleManaDropletImage && this.grayscaleValue > 0) {
            images.push(this.grayscaleManaDropletImage);
        }
        if (this.grayscaleStarImage && this.grayscaleValue > 0) {
            images.push(this.grayscaleStarImage);
        }
        return images;
    }

    /**
     * Update the overlay crop to reveal from bottom to top
     */
    updateOverlayCrop() {
        if (!this.cooldownOverlayImage) {
            return;
        }
        // Get the actual texture dimensions (not display size)
        const textureWidth = this.cooldownOverlayImage.width;
        const textureHeight = this.cooldownOverlayImage.height;

        // Calculate the revealed height (from bottom to top)
        const revealedHeight = Math.round(textureHeight * this.cooldownProgress);

        // Use setCrop to show the top portion of the overlay
        // setCrop(x, y, width, height) - coordinates are in texture space
        // With origin (0.5, 0.0), the top stays anchored as we reveal downward
        this.cooldownOverlayImage.setCrop(0, 0, textureWidth, revealedHeight);

        this.cooldownOverlayImage.setVisible(this.cooldownProgress > 0);
    }

    /**
     * Set the reveal progress for the overlay (0.0 to 1.0)
     * @param {number} progress - Reveal progress from 0.0 (fully hidden) to 1.0 (fully revealed)
     */
    setOverlayRevealProgress(progress) {
        this.cooldownProgress = Math.max(0, Math.min(1, 1 - progress));
        this.updateOverlayCrop();
    }

    /**
     * Update the card position
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {number} [scaleRatio] - Optional scale ratio (current scale / base scale) for drag operations
     */
    updatePosition(x, y, scaleRatio = 1.0) {
        this.x = x;
        this.y = y;

        if (this.borderImage) {
            this.borderImage.setPosition(x, y);
        }
        if (this.cooldownOverlayImage) {
            this.cooldownOverlayImage.setPosition(this.x, this.y - 92 * this.scale);
        }
        if (this.cardImage) {
            this.cardImage.setPosition(x, y - 9 * this.scale);
        }
        if (this.starImage) {
            this.starImage.setPosition(x, y + 29 * this.scale);
        }
        if (this.manaDropletImage) {
            this.manaDropletImage.setPosition(x, y + 66 * this.scale);
        }
        if (this.grayscaleCardImage) {
            this.grayscaleCardImage.setPosition(this.cardImage.x, this.cardImage.y);
        }
        if (this.grayscaleStarImage) {
            this.grayscaleStarImage.setPosition(this.starImage.x, this.starImage.y);
        }
        if (this.grayscaleManaDropletImage) {
            this.grayscaleManaDropletImage.setPosition(this.manaDropletImage.x, this.manaDropletImage.y);
        }
        if (this.manaCostText) {
            this.manaCostText.setPosition(x, y + 72 * this.scale);
        }
    }

    /**
     * Set the border tint color
     * @param {number} color - Tint color in hex format (e.g., 0x00ff00 for green)
     */
    setBorderTint(color) {
        if (this.borderImage) {
            this.borderImage.setTint(color);
        }
    }

    /**
     * Clear the border tint
     */
    clearBorderTint() {
        if (this.borderImage) {
            this.borderImage.clearTint();
        }
    }

    /**
     * Show the card
     */
    show() {
        this.getActiveImages().forEach(image => image.setVisible(true));
        if (this.manaCostText) {
            this.manaCostText.setVisible(true);
        }
    }

    /**
     * Hide the card
     */
    hide() {
        this.getActiveImages().forEach(image => image.setVisible(false));
        if (this.manaCostText) {
            this.manaCostText.setVisible(false);
        }
    }

    /**
     * Make the card interactive
     * @param {object} options - Phaser interactive options
     */
    setInteractive(options = { useHandCursor: true }) {
        const target = this.cardImage;
        if (target) {
            target.setInteractive(options);
        }
    }

    setGrayscaleValue(value) {
        this.grayscaleValue = value;
        if (!this.grayscaleCardImage) {
            return;
        }
        if (value > 0) {
            this.grayscaleCardImage.setVisible(true);
            this.grayscaleCardImage.setAlpha(value);
            if (this.grayscaleManaDropletImage) {
                this.grayscaleManaDropletImage.setVisible(true);
                this.grayscaleManaDropletImage.setAlpha(value);
            }
            if (this.grayscaleStarImage) {
                this.grayscaleStarImage.setVisible(true);
                this.grayscaleStarImage.setAlpha(value);
            }
        } else {
            this.grayscaleCardImage.setVisible(false);
            if (this.grayscaleManaDropletImage) {
                this.grayscaleManaDropletImage.setVisible(false);
            }
            if (this.grayscaleStarImage) {
                this.grayscaleStarImage.setVisible(false);
            }
        }
    }

    /**
     * Destroy the card and clean up resources
     */
    destroy() {
        this.getAllImages().forEach(image => this.scene.imageManager.destroyImage(image));
        this.borderImage = null;
        this.cooldownOverlayImage = null;
        this.cardImage = null;
        this.starImage = null;
        this.manaDropletImage = null;
        this.grayscaleCardImage = null;
        this.grayscaleManaDropletImage = null;
        this.grayscaleStarImage = null;
        if (this.manaCostText) {
            this.manaCostText.destroy();
            this.manaCostText = null;
        }
    }
}
