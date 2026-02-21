// -------------------------------------------------
// Card Drag Manager - Handles card dragging functionality
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { getCardManaCost, getCardData, CardId, TowerCardIds } from "../../config/card-data.js";
import { eventBus, events } from "../eventBus.js";
import { Card } from "./Card.js";
import { CARD_SCALE } from "./CardHand.js";

export class CardDragManager {
    constructor(scene) {
        this.scene = scene;

        this.isDraggingCard = false;
        this.draggedCardId = null; // CardId value
        this.draggedCardVisual = null; // Card instance for dragged card
        this.dragStartX = null;
        this.dragStartY = null;
        this.dragThreshold = 8; // pixels
        this.CARD_DRAG_CANCEL_DISTANCE = 80; // pixels - distance below menu Y where scale becomes 0
    }

    /**
     * Start dragging a card
     * @param {string} cardId - The card ID (CardId value)
     * @param {Phaser.Input.Pointer} pointer - The pointer object
     */
    startCardDrag(cardId, pointer) {
        // Block if card is on cooldown
        const cardButton = this.scene.playerHand?.getCardWithId(cardId);
        if (cardButton?.isOnCooldown?.()) {
            this.scene.errorMessageManager?.showOnCooldown();
            return;
        }

        // Block if not enough mana
        const manaCost = getCardManaCost(cardId);
        const manaMeter = this.scene.uiManager?.manaMeter;
        if (manaMeter && manaMeter.manaCount < manaCost) {
            this.scene.errorMessageManager?.showInsufficientMana();
            return;
        }

        this.isDraggingCard = true;
        this.draggedCardId = cardId;
        this.dragStartX = pointer.worldX ?? pointer.x;
        this.dragStartY = pointer.worldY ?? pointer.y;

        // Emit event that card drag started
        eventBus.emit(events.cardDragManager.dragStarted);

        // Verify card exists in card data
        const cardData = getCardData(cardId);
        if (!cardData) {
            console.warn(`Unknown card ID for drag: ${cardId}`);
            this.isDraggingCard = false;
            return;
        }

        // Create dragged card visual as a Card instance (includes mana cost text and star)
        this.draggedCardVisual = new Card({
            scene: this.scene,
            cardId: cardId,
            x: pointer.x,
            y: pointer.y,
            scale: 0.5375,
            depth: 100, // High depth to appear above other UI
            showBorder: true,
            isUI: true, // Mark as UI element for proper screen scaling
        });

        this.draggedCardVisual.setBorderTint(0x00ff00);

        // Hide the original card in the menu
        if (this.scene.playerHand) {
            const cardButton = this.scene.playerHand.getCardWithId(cardId);
            if (cardButton) {
                cardButton.hide();
            }
        }

        this.updateCardDrag(pointer);
    }

    /**
     * Update dragged card position
     * @param {Phaser.Input.Pointer} pointer - The pointer object
     */
    updateCardDrag(pointer) {
        if (!this.isDraggingCard || !this.draggedCardVisual) {
            return;
        }

        // Calculate scale first to pass to updatePosition
        const bottomY = screenUtils.getDesignHeight();
        const menuY = bottomY - 150;
        const distanceFromMenu = menuY - pointer.worldY;
        let scale = Math.max(0.0, Math.min(1.0, 1.0 - distanceFromMenu / this.CARD_DRAG_CANCEL_DISTANCE));

        // Apply scale to dragged card visual
        const finalScale = CARD_SCALE * scale;

        this.draggedCardVisual.setScale(finalScale);
        // Update position with scale ratio so mana droplet position is calculated correctly
        this.draggedCardVisual.updatePosition(pointer.worldX ?? pointer.x, pointer.worldY ?? pointer.y, scale);

        const isOverGridArea = this.scene.gridManager.isPointerInGridArea(pointer);
        const gridManager = this.scene.gridManager;
        gridManager.drawGrid();
        if (isOverGridArea) {
            const designX = pointer.worldX ?? pointer.x;
            const designY = pointer.worldY ?? pointer.y;
            const area = getCardData(this.draggedCardId)?.attackArea;

            if (area) {
                if (area.type === "column") {
                    const snapped = gridManager.snapToGrid(pointer.worldX, pointer.worldY);
                    gridManager.highlightColumn(snapped.gridX);
                } else if (area.type === "circle" && typeof area.radius === "number") {
                    gridManager.highlightCircle(designX, designY, area.radius);
                } else if (area.type === "area") {
                    gridManager.highlightArea(designX, designY, area.left, area.right, area.top, area.bottom);
                }
            }
        }
    }

    /**
     * Handle pointer move event - handle drag updates and threshold detection
     * @param {Phaser.Input.Pointer} pointer - The pointer object
     */
    handlePointerMove(pointer) {
        // Handle card dragging
        if (this.isDraggingCard) {
            this.updateCardDrag(pointer);
        }

        if (TowerCardIds.includes(this.draggedCardId)) {
            this.scene.towerEditor.handlePointerMove(pointer);
        }
    }

    /**
     * Handle pointer up event - handle drag end
     * @param {Phaser.Input.Pointer} pointer - The pointer object
     * @returns {boolean} True if event was handled
     */
    handlePointerUp(pointer) {
        // Handle card drag end
        if (this.isDraggingCard) {
            this.endCardDrag(pointer);
            return true; // Event was handled
        }

        // Clear drag tracking if we were tracking but didn't start dragging
        // (This happens when user presses on map but releases without moving enough)
        this.dragStartX = null;
        this.dragStartY = null;

        return false; // Event was not handled
    }

    /**
     * Force cancel any active drag without placing ability.
     * Used when drag is interrupted (pointer left game, tab lost focus, etc.)
     */
    cancelDrag() {
        this.reset();
        // Emit event that card drag was cancelled
        eventBus.emit(events.cardDragManager.dragCancelled);
    }

    /**
     * End card drag and place ability
     * @param {Phaser.Input.Pointer} pointer - The pointer object
     */
    endCardDrag(pointer) {
        if (!this.isDraggingCard) {
            this.dragStartX = null;
            this.dragStartY = null;
            return;
        }
        const cardId = this.draggedCardId;

        this.reset();

        this.scene.towerEditor.handlePointerUp(pointer);

        // Check if scale is 0 (or very close to 0) - cancel drag without placing ability
        if (!this.scene.gridManager.isPointerInGridArea(pointer)) {
            // Emit event that card drag was cancelled (card put back)
            eventBus.emit(events.cardDragManager.dragCancelled);
        } else {
            const manaMeter = this.scene.uiManager?.manaMeter;
            const manaCost = getCardManaCost(cardId);
            const hasEnoughMana = !manaMeter || manaMeter.manaCount >= manaCost;

            if (!hasEnoughMana) {
                this.scene.errorMessageManager?.showInsufficientMana();
                eventBus.emit(events.cardDragManager.dragCancelled);
            } else if (TowerCardIds.includes(cardId)) {
                const snapped = this.scene.gridManager.snapToGrid(pointer.worldX, pointer.worldY);
                if (this.scene.towerEditor?.isGridCellOccupied(snapped.gridX, snapped.gridY)) {
                    this.scene.errorMessageManager?.showCantBuildHere();
                    eventBus.emit(events.cardDragManager.dragCancelled);
                } else {
                    if (manaMeter) {
                        manaMeter.consumeMana(manaCost);
                    }
                    if (this.scene.playerHand) {
                        this.scene.playerHand.useCard(cardId);
                    }
                    eventBus.emit(events.cardDragManager.cardUsed, cardId, pointer);
                }
            } else {
                // Consume mana
                if (manaMeter) {
                    manaMeter.consumeMana(manaCost);
                }

                // Clear selected card state
                if (this.scene.playerHand) {
                    this.scene.playerHand.useCard(cardId);
                }

                eventBus.emit(events.cardDragManager.cardUsed, cardId, pointer);
            }
        }
    }

    reset() {
        // Destroy dragged card visual
        if (this.draggedCardVisual) {
            this.draggedCardVisual.destroy();
            this.draggedCardVisual = null;
        }

        // Show the original card again
        if (this.scene.playerHand) {
            const cardButton = this.scene.playerHand.getCardWithId(this.draggedCardId);
            if (cardButton) {
                cardButton.show();
                cardButton.clearBorderTint();
            }
        }

        // Hide grid
        if (this.scene.gridManager) {
            this.scene.gridManager.clearGrid();
        }

        // Reset drag state
        this.isDraggingCard = false;
        this.draggedCardId = null;
        this.dragStartX = null;
        this.dragStartY = null;

        // Clear selected card state
        if (this.scene.playerHand) {
            this.scene.playerHand.clearSelectedCard();
        }
    }
}
