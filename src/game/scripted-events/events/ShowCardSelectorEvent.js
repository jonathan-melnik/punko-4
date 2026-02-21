/**
 * ShowCardSelectorEvent - Shows the boosters menu and optionally waits for a card to be selected.
 * In this playable there is no player hand; card selection is via the boosters menu only.
 */
class ShowCardSelectorEvent {
    constructor(scene, withHandPointer = false, dontWait = false, direction = undefined, movementLength = undefined) {
        this.scene = scene;
        this.dontWait = dontWait;
    }

    execute() {
        if (this.dontWait) {
            return Promise.resolve();
        }
        if (this.scene.boostersMenu) {
            return this.scene.boostersMenu.show();
        }
        return Promise.resolve();
    }

    cleanupHandPointer() {
        // No hand pointer in this playable.
    }
}

export { ShowCardSelectorEvent };
