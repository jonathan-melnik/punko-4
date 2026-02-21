import { eventBus, events } from "../../eventBus.js";

class StopShootingUntilCardUsedEvent {
    constructor(scene, dontWait = false) {
        this.scene = scene;
        this.dontWait = dontWait;
        this.originalShootingEnabled = null; // Store original shooting state
        this.onCardUsedHandler = null;
    }

    execute() {
        // Store original shooting state
        if (this.scene.punko) {
            this.originalShootingEnabled = this.scene.punko.shootingEnabled;
            // Disable shooting
            this.scene.punko.shootingEnabled = false;
        }

        // If dontWait is true, resolve immediately without waiting for card to be used
        if (this.dontWait) {
            return Promise.resolve();
        }

        // Return a promise that resolves when card is used
        return new Promise(resolve => {
            // Set up event listener for card usage
            const onCardUsed = cardId => {
                // Re-enable shooting
                this.resumeShooting();

                // Remove event listener
                eventBus.removeListener(events.cardDragManager.cardUsed, onCardUsed);

                // Resolve the promise
                resolve();
            };

            // Listen for card usage event
            eventBus.on(events.cardDragManager.cardUsed, onCardUsed);

            // Store event handler for cleanup
            this.onCardUsedHandler = onCardUsed;
        });
    }

    resumeShooting() {
        // Restore original shooting state
        if (this.scene.punko && this.originalShootingEnabled !== null) {
            this.scene.punko.shootingEnabled = this.originalShootingEnabled;
        }
        this.originalShootingEnabled = null;
    }
}

export { StopShootingUntilCardUsedEvent };
