class SetCardsEvent {
    constructor(scene, cardIds) {
        this.scene = scene;
        this.cardIds = cardIds;
    }

    execute() {
        // No player hand in this playable.
        return Promise.resolve();
    }
}

export { SetCardsEvent };

