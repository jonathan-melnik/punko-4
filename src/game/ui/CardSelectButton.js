// -------------------------------------------------
// Card Select Button - Represents a selectable card button in the level up menu
// -------------------------------------------------

import { Card } from "./Card.js";
import { getCardData } from "../../config/card-data.js";

export class CardSelectButton {
    constructor(config) {
        this.scene = config.scene || null;
        this.parentContainer = config.parentContainer || null;
        this.textParentContainer = config.textParentContainer || this.parentContainer;
        this.x = config.x;
        this.y = config.y;
        this.text = config.text;
        this.description = config.description || "";
        this.cardId = config.cardId || null; // CardId value
        this.starCount = config.starCount ?? 1; // Card level for star display (1-based)
        this.onPointerDown = config.onPointerDown || (() => { });
        this.depth = config.depth || 0;
        this.textDepth = config.textDepth || 1;
        this.scaleFactor = config.scaleFactor ?? 1;
        this.textYOffset = config.textYOffset || -100; // Vertical offset for text relative to button
        this.descriptionTextOffsetX = config.descriptionTextOffsetX || -43; // Horizontal offset for description text relative to button
        this.descriptionYOffset = config.descriptionYOffset || 20; // Vertical offset for description relative to button
        this.cardYOffset = -36; // Vertical offset for card relative to button
        this.baseButtonScale = 0.6 * this.scaleFactor;
        this.baseCardScale = 0.475 * this.scaleFactor;
        this.baseTitleScale = 0.5;
        this.baseDescriptionScale = 0.5;
        this.scaleMultiplier = 1;
        this.childDepths = {
            button: 0,
            card: 10,
            title: 100 + this.textDepth,
            descriptionContainer: 110 + this.textDepth,
            descriptionPiece: 120 + this.textDepth,
        };

        this.buttonImage = null;
        this.titleText = null;
        this.card = null;
        this.descriptionText = null;
        this.descriptionTextPieces = [];
        this.detachedManaText = null;

        this.buttonImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "CardSelectContainer",
            x: this.x,
            y: this.y,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth,
            scaleX: this.baseButtonScale,
            scaleY: this.baseButtonScale,
        });

        // Make button interactive
        if (this.buttonImage) {
            this.buttonImage.setDepth(this.getAbsoluteDepth(this.childDepths.button));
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
        this.card.container.setDepth(this.getAbsoluteDepth(this.childDepths.card));
        if (this.parentContainer) {
            this.parentContainer.add(this.card.container);
        }
        if (this.card?.manaCostText && this.textParentContainer) {
            this.card.container.remove(this.card.manaCostText);
            this.card.manaCostText.setDepth(this.getAbsoluteDepth(this.childDepths.title - 1));
            this.textParentContainer.add(this.card.manaCostText);
            this.detachedManaText = this.card.manaCostText;
        }

        // Create button title text
        this.titleText = this.scene.textManager.addText({
            text: this.text,
            fontSize: 10 * 2 * this.scaleFactor,
            fill: "#ffffff",
            align: "center",
            strokeColor: "#000000",
            strokeThickness: 6,
            origin: { x: 0.5, y: 0.5 },
            depth: this.textDepth,
            scale: this.baseTitleScale,
        });
        this.titleText.setDepth(this.getAbsoluteDepth(this.childDepths.title));
        if (this.textParentContainer) {
            this.textParentContainer.add(this.titleText);
        }

        // Create description text container (supports inline token coloring)
        this.descriptionText = this.scene.add.container(0, 0);
        this.descriptionText.setDepth(this.getAbsoluteDepth(this.childDepths.descriptionContainer));
        if (this.textParentContainer) {
            this.textParentContainer.add(this.descriptionText);
        }
        this.renderDescriptionText();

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
        let textChanged = false;
        let descriptionChanged = false;

        if (config.text !== undefined && config.text !== this.text) {
            this.text = config.text;
            textChanged = true;
        }

        if (config.description !== undefined && config.description !== this.description) {
            this.description = config.description;
            descriptionChanged = true;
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
                this.destroyDescriptionTextPieces();
                this.descriptionText.removeAll(true);
                this.descriptionText.destroy();
                this.descriptionText = null;
            }

            // Recreate the elements
            this.create();

            // Update positions after recreating to ensure they use current x, y values
            this.updatePosition(this.x, this.y);
        } else {
            if (textChanged && this.titleText) {
                this.titleText.setText(this.text);
            }
            if (descriptionChanged) {
                this.renderDescriptionText();
            }
        }
    }

    getDescriptionTokenColor(token) {
        // Highlight signed stat deltas (e.g. +1, -12%, +0.5) in green.
        const normalizedToken = String(token || "").replace(/[.,!?;:)\]]+$/, "");
        return /^[+-]\d+(?:\.\d+)?%?$/.test(normalizedToken) ? "#6DDB7B" : "#ffffff";
    }

    tokenizeDescriptionText(text) {
        return String(text || "")
            .split(/(\n|[^\S\n]+)/)
            .filter(token => token.length > 0);
    }

    hasColoredDescriptionTokens(tokens) {
        return tokens.some(token => {
            if (token === "\n" || /^[^\S\n]+$/.test(token)) {
                return false;
            }
            return this.getDescriptionTokenColor(token) !== "#ffffff";
        });
    }

    renderDescriptionText() {
        if (!this.descriptionText) {
            return;
        }

        this.destroyDescriptionTextPieces();
        this.descriptionText.removeAll(true);

        const wrapWidth = 160;
        // Tokenized layout uses displayWidth (already includes text scale),
        // so compare against a scaled wrap width to match Phaser word-wrap behavior.
        const tokenWrapWidth = wrapWidth * this.baseDescriptionScale;
        const rawDescriptionLines = String(this.description || "").split("\n");
        const lineDescriptors = rawDescriptionLines.map(lineText => {
            const tokens = this.tokenizeDescriptionText(lineText);
            return {
                lineText,
                tokens,
                hasColoredTokens: this.hasColoredDescriptionTokens(tokens),
            };
        });
        const hasAnyColoredLines = lineDescriptors.some(line => line.hasColoredTokens);

        if (!hasAnyColoredLines) {
            const piece = this.scene.textManager.addText({
                text: this.description,
                fontSize: 10 * 2 * this.scaleFactor,
                fill: "#ffffff",
                align: "left",
                strokeColor: "#000000",
                strokeThickness: 5,
                origin: { x: 0, y: 0 },
                depth: this.textDepth,
                scale: this.baseDescriptionScale,
            });
            piece.setDepth(this.childDepths.descriptionPiece);
            piece.setWordWrapWidth(wrapWidth);
            piece.setPosition(0, 0);
            this.descriptionText.add(piece);
            this.descriptionTextPieces.push(piece);
            this.sortContainerByDepth(this.descriptionText);
            return;
        }

        const spaceProbe = this.scene.textManager.addText({
            text: " ",
            fontSize: 10 * 2 * this.scaleFactor,
            fill: "#ffffff",
            align: "left",
            strokeColor: "#000000",
            strokeThickness: 5,
            origin: { x: 0, y: 0 },
            depth: this.textDepth,
            scale: this.baseDescriptionScale,
        });
        const spaceWidth = spaceProbe.displayWidth;
        const defaultLineHeight = spaceProbe.displayHeight;
        spaceProbe.destroy();

        let cursorY = 0;
        for (const lineDescriptor of lineDescriptors) {
            const { lineText, tokens, hasColoredTokens } = lineDescriptor;

            if (!hasColoredTokens) {
                if (lineText.length === 0) {
                    cursorY += defaultLineHeight;
                    continue;
                }

                const piece = this.scene.textManager.addText({
                    text: lineText,
                    fontSize: 10 * 2 * this.scaleFactor,
                    fill: "#ffffff",
                    align: "left",
                    strokeColor: "#000000",
                    strokeThickness: 5,
                    origin: { x: 0, y: 0 },
                    depth: this.textDepth,
                    scale: this.baseDescriptionScale,
                });
                piece.setDepth(this.childDepths.descriptionPiece);
                piece.setWordWrapWidth(wrapWidth);
                piece.setPosition(0, cursorY);
                this.descriptionText.add(piece);
                this.descriptionTextPieces.push(piece);
                cursorY += piece.displayHeight || defaultLineHeight;
                continue;
            }

            let cursorX = 0;
            let currentLineHeight = defaultLineHeight;
            let pendingSpaceWidth = 0;

            for (const token of tokens) {
                const isWhitespace = /^[^\S\n]+$/.test(token);
                if (isWhitespace) {
                    if (cursorX === 0) {
                        continue;
                    }
                    pendingSpaceWidth += token.length * spaceWidth;
                    continue;
                }

                const piece = this.scene.textManager.addText({
                    text: token,
                    fontSize: 10 * 2 * this.scaleFactor,
                    fill: this.getDescriptionTokenColor(token),
                    align: "left",
                    strokeColor: "#000000",
                    strokeThickness: 5,
                    origin: { x: 0, y: 0 },
                    depth: this.textDepth,
                    scale: this.baseDescriptionScale,
                });
                piece.setDepth(this.childDepths.descriptionPiece);

                const pieceWidth = piece.displayWidth;
                const pieceHeight = piece.displayHeight;

                const prefixWidth = cursorX > 0 ? pendingSpaceWidth : 0;
                if (cursorX > 0 && cursorX + prefixWidth + pieceWidth > tokenWrapWidth) {
                    cursorX = 0;
                    cursorY += currentLineHeight;
                    currentLineHeight = pieceHeight;
                    pendingSpaceWidth = 0;
                } else {
                    currentLineHeight = Math.max(currentLineHeight, pieceHeight);
                }

                const appliedPrefixWidth = cursorX > 0 ? pendingSpaceWidth : 0;
                piece.setPosition(cursorX + appliedPrefixWidth, cursorY);
                this.descriptionText.add(piece);
                this.descriptionTextPieces.push(piece);
                cursorX += appliedPrefixWidth + pieceWidth;
                pendingSpaceWidth = 0;
            }

            cursorY += currentLineHeight;
        }

        this.sortContainerByDepth(this.descriptionText);
    }

    sortContainerByDepth(container) {
        if (!container || typeof container.sort !== "function") {
            return;
        }
        container.sort("depth");
    }

    getAbsoluteDepth(localDepth) {
        return this.depth + localDepth;
    }

    destroyDescriptionTextPieces() {
        if (this.descriptionTextPieces.length === 0) {
            return;
        }

        for (const piece of this.descriptionTextPieces) {
            if (piece && typeof piece.destroy === "function") {
                piece.destroy();
            }
        }
        this.descriptionTextPieces = [];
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
        if (this.descriptionText) {
            this.descriptionText.setPosition(
                x + this.descriptionTextOffsetX * this.scaleFactor * multiplier,
                y + this.descriptionYOffset * this.scaleFactor * multiplier
            );
            this.descriptionText.setScale(multiplier);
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
        if (this.descriptionText) this.descriptionText.setVisible(true);
    }

    /**
     * Hide the button
     */
    hide() {
        if (this.buttonImage) this.buttonImage.setVisible(false);
        if (this.card?.container) this.card.container.setVisible(false);
        if (this.detachedManaText) this.detachedManaText.setVisible(false);
        if (this.titleText) this.titleText.setVisible(false);
        if (this.descriptionText) this.descriptionText.setVisible(false);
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
        if (this.descriptionText) {
            this.destroyDescriptionTextPieces();
            this.descriptionText.removeAll(true);
            this.descriptionText.destroy();
            this.descriptionText = null;
        }
        this.descriptionTextPieces = [];
    }
}
