import { getCardData } from "../../../config/card-data.js";

/**
 * AddCardsEvent - Adds cards to the player's hand
 * Cards that are already in the hand are skipped (no duplicates)
 * Cards with a 'replaces' property will replace the specified card
 */
class AddCardsEvent {
    constructor(scene, cardIds) {
        this.scene = scene;
        this.cardIds = cardIds; // Array of card IDs to add
    }

    execute() {
        if (this.scene.playerHand && this.cardIds) {
            // Get the current cards in the hand (copy so we can mutate)
            const currentCardIds = [...this.scene.playerHand.cardIds];

            // Add each card if not already present, handling replacements
            for (const cardId of this.cardIds) {
                if (!currentCardIds.includes(cardId)) {
                    // Check if this card replaces another card
                    const cardData = getCardData(cardId);
                    if (cardData && cardData.replaces) {
                        // Remove the replaced card from the current list
                        const replacedCardIndex = currentCardIds.indexOf(cardData.replaces);
                        if (replacedCardIndex !== -1) {
                            currentCardIds.splice(replacedCardIndex, 1);
                        }
                    }
                    currentCardIds.push(cardId);
                }
            }

            // Update the hand with the new card list
            this.scene.playerHand.setCards(currentCardIds);
        }

        return Promise.resolve();
    }
}

export { AddCardsEvent };
