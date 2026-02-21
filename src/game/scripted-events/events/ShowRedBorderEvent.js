class ShowRedBorderEvent {
    constructor(scene) {
        this.scene = scene;
    }

    execute() {
        if (this.scene.showRedBorder) {
            this.scene.showRedBorder();
        }
        // Return resolved promise for synchronous events
        return Promise.resolve();
    }
}

export { ShowRedBorderEvent };
