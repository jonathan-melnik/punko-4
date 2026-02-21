class SetCardsEvent {
    constructor(scene, cardIds) {
        this.scene = scene;
        this.cardIds = cardIds;
    }

    execute() {
        // Set the active cards in the card select menu
        if (this.scene.playerHand) {
            this.scene.playerHand.setCards(this.cardIds);
        }
        // Return resolved promise for synchronous events
        return Promise.resolve();
    }
}

export { SetCardsEvent };

