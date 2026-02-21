class SetShootingEnabledEvent {
    constructor(scene, enabled) {
        this.scene = scene;
        this.enabled = enabled;
    }

    execute() {
        if (this.scene.punko) {
            this.scene.punko.shootingEnabled = this.enabled;
        }
        // Return resolved promise for synchronous events
        return Promise.resolve();
    }
}

export { SetShootingEnabledEvent };

