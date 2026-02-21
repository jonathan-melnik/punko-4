/**
 * ShowBoostersMenuEvent - Shows a booster card selection menu
 * When a card is selected, it is added to the card select menu
 */
class ShowBoostersMenuEvent {
    constructor(scene, cardIds = null, dontWait = false) {
        this.scene = scene;
        this.cardIds = cardIds; // Array of card IDs to show as options (null = show all)
        this.dontWait = dontWait;
    }

    async execute() {
        // Show the boosters menu
        if (this.scene.boostersMenu) {
            const selectedCardId = await this.scene.boostersMenu.show(this.cardIds);
            // If a card was selected, add it to the card select menu and mark for script completion
            if (selectedCardId) {
                this.scene.boostersMenuCardSelected = true;
                if (this.scene.playerHand) {
                    this.scene.playerHand.addCard(selectedCardId);
                }
            }
        }

        return Promise.resolve();
    }
}

export { ShowBoostersMenuEvent };
