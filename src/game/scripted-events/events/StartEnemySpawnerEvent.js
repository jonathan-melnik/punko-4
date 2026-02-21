class StartEnemySpawnerEvent {
    constructor(scene, configUrl = null) {
        this.scene = scene;
        this.configUrl = configUrl;
    }

    execute() {
        if (this.scene.enemySpawner) {
            return this.scene.enemySpawner.start(this.configUrl);
        }
        return Promise.resolve();
    }
}

export { StartEnemySpawnerEvent };
