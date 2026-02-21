class HideSurviveTheZombiesEvent {
    constructor(scene, fadeDuration = 500) {
        this.scene = scene;
        this.fadeDuration = fadeDuration;
    }

    execute() {
        if (this.scene.uiManager && this.scene.uiManager.hideSurviveTheZombies) {
            this.scene.uiManager.hideSurviveTheZombies(this.fadeDuration);
        }
        // Return resolved promise for synchronous events
        return Promise.resolve();
    }
}

export { HideSurviveTheZombiesEvent };

