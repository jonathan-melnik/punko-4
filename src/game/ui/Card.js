// -------------------------------------------------
// Card - Reusable card visual component (container-based, no image manager)
// -------------------------------------------------

import { getCardData } from "../../config/card-data.js";
import ImageObject from "../../objects/ImageObject.js";
import { eventBus, events } from "../events/eventBus.js";

export class Card {
    constructor(config) {
        this.scene = config.scene || null;
        this.cardId = config.cardId || null;
        this.scale = config.scale || 1;
        this.depth = config.depth || 0;
        this.showBorder = config.showBorder !== undefined ? config.showBorder : false;
        this.showStar = config.showStar !== undefined ? config.showStar : true;
        this.starCount = config.starCount !== undefined
            ? Math.max(0, Math.min(5, Math.round(config.starCount)))
            : (this.showStar ? 1 : 0);
        this.isUI = config.isUI !== undefined ? config.isUI : false;
        this.cardImageKey = null;
        this.cardImage = null;
        this.borderImage = null;
        this.starImages = [];
        this.manaDropletImage = null;
        this.manaCostText = null;
        this.container = null;

        if (!this.cardId) {
            throw new Error("Card ID is required");
        }
        const cardData = getCardData(this.cardId);
        if (!cardData) {
            throw new Error(`Card data not found for cardId: ${this.cardId}`);
        }
        this.cardImageKey = cardData.assetKey;

        this.container = this.scene.add.container(0, 0);
        this.container.setDepth(this.depth);
        this.container.setScale(this.scale);

        // Border (local 0, 0) - relative scale 1.65
        this.borderImage = new ImageObject(this.scene, {
            assetKey: "card-white-border",
            isUI: this.isUI,
            depth: 0,
            visible: this.showBorder,
        });
        this.container.add(this.borderImage);
        this.borderImage.setScale(1.65);

        // Card image (local 0, -9) - relative scale 1
        this.cardImage = new ImageObject(this.scene, {
            assetKey: this.cardImageKey,
            isUI: this.isUI,
            depth: 0,
        });
        this.cardImage.setPosition(0, -9);
        this.cardImage.setScale(1);
        this.container.add(this.cardImage);

        // Stars (local positions, row centered) - relative scale 0.8
        const starY = 29;
        const spacing = Card.STAR_SPACING;
        const n = this.starCount;
        for (let i = 0; i < n; i++) {
            const starImg = new ImageObject(this.scene, {
                assetKey: "card-star",
                isUI: this.isUI,
                depth: 0,
            });
            const starX = n === 1 ? 0 : (i - (n - 1) / 2) * spacing;
            starImg.setPosition(starX, starY);
            starImg.setScale(0.8);
            this.container.add(starImg);
            this.starImages.push(starImg);
        }

        // Mana droplet (local 0, 66) - relative scale 0.55
        if (cardData.manaCost !== undefined) {
            this.manaDropletImage = new ImageObject(this.scene, {
                assetKey: "mana-droplet",
                isUI: this.isUI,
                depth: 0,
            });
            this.manaDropletImage.setPosition(0, 66);
            this.manaDropletImage.setScale(0.55);
            this.container.add(this.manaDropletImage);
        }

        // Mana cost text (local 0, 72) - use Phaser.Text so we can add to container (TextObject adds itself to scene)
        if (cardData.manaCost !== undefined) {
            const fontSize = Math.round(64 * this.scale);
            this.manaCostText = this.scene.add.text(0, 72, cardData.manaCost.toString(), {
                fontSize,
                fill: "#ffffff",
                fontFamily: "'Lilita One', Arial, sans-serif",
                align: "center",
                stroke: "#000000",
                strokeThickness: 6,
            });
            this.manaCostText.setOrigin(0.5, 0.5);
            this.container.add(this.manaCostText);
        }

        this.scene.add.existing(this.container);
        eventBus.emit(events.gameObject.created, this.container, this.isUI);

        this.updatePosition(config.x, config.y);
    }

    /** Horizontal spacing between star centers (before scale) */
    static get STAR_SPACING() {
        return 20;
    }

    setScale(scale) {
        this.scale = scale;
        this.container.setScale(scale);
    }

    getWidth() {
        if (this.cardImage) {
            return this.cardImage.displayWidth;
        }
        return 0;
    }

    getImage() {
        return this.cardImage;
    }

    updatePosition(x, y, scaleRatio = 1.0) {
        this.container.setPosition(x, y);
    }

    show() {
        this.container.setVisible(true);
    }

    hide() {
        this.container.setVisible(false);
    }

    destroy() {
        if (this.container) {
            this.container.destroy();
        }
        this.container = null;
        this.borderImage = null;
        this.cardImage = null;
        this.starImages = [];
        this.manaDropletImage = null;
        this.manaCostText = null;
    }
}
