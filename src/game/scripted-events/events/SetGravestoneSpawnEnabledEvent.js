class SetGravestoneSpawnEnabledEvent {
    constructor(scene, enabled) {
        this.scene = scene;
        this.enabled = enabled;
    }

    execute() {
        if (this.scene.enemyManager) {
            this.scene.enemyManager.setGravestoneSpawnEnabled(this.enabled);
        }
        // Return resolved promise for synchronous events
        return Promise.resolve();
    }
}

export { SetGravestoneSpawnEnabledEvent };

