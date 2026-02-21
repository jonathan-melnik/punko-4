class ShowSurviveTheZombiesEvent {
    constructor(scene, fadeDuration = 500) {
        this.scene = scene;
        this.fadeDuration = fadeDuration;
    }

    execute() {
        if (this.scene.uiManager && this.scene.uiManager.showSurviveTheZombies) {
            this.scene.uiManager.showSurviveTheZombies(this.fadeDuration);
        }
        // Return resolved promise for synchronous events
        return Promise.resolve();
    }
}

export { ShowSurviveTheZombiesEvent };

