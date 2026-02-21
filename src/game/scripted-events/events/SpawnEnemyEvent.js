class SpawnEnemyEvent {
    constructor(scene, enemyType, x, y, playSpawnAnimation = false, scriptId = null) {
        this.scene = scene;
        this.enemyType = enemyType;
        this.x = x;
        this.y = y;
        this.playSpawnAnimation = playSpawnAnimation;
        this.scriptId = scriptId;
    }

    execute() {
        this.scene.enemyManager.spawnEnemyAtPosition(this.x, this.y, this.enemyType, this.playSpawnAnimation, this.scriptId);
        // Return resolved promise for synchronous events
        return Promise.resolve();
    }
}

export { SpawnEnemyEvent };

