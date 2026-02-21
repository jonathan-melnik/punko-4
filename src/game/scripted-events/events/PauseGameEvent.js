import { eventBus, events } from "../../eventBus.js";

class PauseGameEvent {
    constructor(scene, delay = 0) {
        this.scene = scene;
        this.delay = delay ?? 0;
    }

    execute() {
        return new Promise(resolve => {
            const doPause = () => {
                eventBus.emit(events.game.gamePaused);
                resolve();
            };
            if (this.delay > 0) {
                this.scene.time.delayedCall(this.delay, doPause);
            } else {
                doPause();
            }
        });
    }
}

export { PauseGameEvent };
