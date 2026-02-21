/**
 * AddCardsEvent - Adds cards to the player's hand (no-op in this playable; no hand).
 * Cards that are already in the hand are skipped (no duplicates)
 * Cards with a 'replaces' property will replace the specified card
 */
class AddCardsEvent {
    constructor(scene, cardIds) {
        this.scene = scene;
        this.cardIds = cardIds; // Array of card IDs to add
    }

    execute() {
        // No player hand in this playable; card selection is via boosters menu only.

        return Promise.resolve();
    }
}

export { AddCardsEvent };
