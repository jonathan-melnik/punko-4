import { eventBus, events } from "../../eventBus.js";

class PauseGameUntilCardUsedEvent {
    constructor(scene, dontWait = false) {
        this.scene = scene;
        this.dontWait = dontWait;
    }

    execute() {
        this.scene.isPaused = true;
        eventBus.emit(events.game.gamePaused);

        if (this.dontWait) {
            return Promise.resolve();
        }

        return new Promise(resolve => {
            const onCardUsed = () => {
                this.scene.isPaused = false;
                eventBus.emit(events.game.gameUnpaused);
                eventBus.removeListener(events.cardDragManager.cardUsed, onCardUsed);
                resolve();
            };

            eventBus.on(events.cardDragManager.cardUsed, onCardUsed);
        });
    }
}

export { PauseGameUntilCardUsedEvent };
