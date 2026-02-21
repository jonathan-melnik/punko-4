class StopEnemiesStreamEvent {
    constructor(scene) {
        this.scene = scene;
    }

    execute() {
        this.scene.enemyManager.stopEnemiesStream();
        return Promise.resolve();
    }
}

export { StopEnemiesStreamEvent };
