class SetEnemySpawnerRateEvent {
    constructor(scene, intervalMs) {
        this.scene = scene;
        this.intervalMs = intervalMs;
    }

    execute() {
        if (this.scene.enemySpawner) {
            this.scene.enemySpawner.setSpawnRate(this.intervalMs);
        }
        return Promise.resolve();
    }
}

export { SetEnemySpawnerRateEvent };
