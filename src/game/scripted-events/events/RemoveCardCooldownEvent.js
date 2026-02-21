/**
 * RemoveCardCooldownEvent - Clears the cooldown for a card so it becomes usable immediately.
 * Used when script wants to let the player use a card again (e.g. Archer) before cooldown would normally finish.
 */
class RemoveCardCooldownEvent {
    constructor(scene, cardId) {
        this.scene = scene;
        this.cardId = cardId;
    }

    execute() {
        if (this.scene.playerHand && this.cardId) {
            this.scene.playerHand.clearCardCooldown(this.cardId);
        }
        return Promise.resolve();
    }
}

export { RemoveCardCooldownEvent };
