class HideRedBorderEvent {
    constructor(scene, duration = 500) {
        this.scene = scene;
        this.duration = duration;
    }

    execute() {
        if (this.scene.hideRedBorder) {
            this.scene.hideRedBorder(this.duration);
        }
        // Return resolved promise for synchronous events
        return Promise.resolve();
    }
}

export { HideRedBorderEvent };

