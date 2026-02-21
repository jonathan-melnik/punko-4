import { eventBus, events } from "../../eventBus.js";

class StopEnemiesUntilCardUsedEvent {
    constructor(scene, dontWait = false) {
        this.scene = scene;
        this.dontWait = dontWait;
        this.enemyStates = new Map(); // Store original states of enemies
        this.checkInterval = null;
    }

    stopAllEnemies() {
        // Stop all enemies by disabling their movement
        if (this.scene.enemyManager && this.scene.enemyManager.enemies) {
            for (const enemy of this.scene.enemyManager.enemies) {
                if (enemy.isActive && !enemy.isDead) {
                    // Only store state if we haven't already stored it for this enemy
                    if (!this.enemyStates.has(enemy)) {
                        this.enemyStates.set(enemy, enemy.isStopped());
                    }
                    // Stop movement
                    enemy.setStopped(true);
                }
            }
        }
    }

    execute() {
        // Initialize enemy states map
        this.enemyStates.clear();

        // Stop all existing enemies
        this.stopAllEnemies();

        // If dontWait is true, resolve immediately without waiting for card to be used
        if (this.dontWait) {
            return Promise.resolve();
        }

        // Pause the game and emit pause event when waiting for card selection
        this.scene.isPaused = true;
        eventBus.emit(events.game.gamePaused);

        // Return a promise that resolves when card is used
        return new Promise(resolve => {
            // Set up event listener for card usage
            const onCardUsed = cardId => {
                // Unpause the game and emit unpause event before resuming enemy movement
                this.scene.isPaused = false;
                eventBus.emit(events.game.gameUnpaused);

                // Resume enemy movement
                this.resumeEnemyMovement();

                // Clean up interval
                if (this.checkInterval) {
                    this.checkInterval.remove();
                    this.checkInterval = null;
                }

                // Remove event listener
                eventBus.removeListener(events.cardDragManager.cardUsed, onCardUsed);

                // Resolve the promise
                resolve();
            };

            // Listen for card usage event
            eventBus.on(events.cardDragManager.cardUsed, onCardUsed);

            // Store event handler for cleanup
            this.onCardUsedHandler = onCardUsed;

            // Also stop any newly spawned enemies while waiting
            // Set up interval to continuously stop new enemies
            this.checkInterval = this.scene.time.addEvent({
                delay: 50, // Check every 50ms
                loop: true,
                callback: () => {
                    this.stopAllEnemies();
                },
            });
        });
    }

    resumeEnemyMovement() {
        // Restore original movement state for all enemies
        if (this.scene.enemyManager && this.scene.enemyManager.enemies) {
            for (const enemy of this.scene.enemyManager.enemies) {
                if (enemy.isActive && !enemy.isDead && this.enemyStates.has(enemy)) {
                    enemy.setStopped(false);
                }
            }
        }

        this.enemyStates.clear();
    }
}

export { StopEnemiesUntilCardUsedEvent };
