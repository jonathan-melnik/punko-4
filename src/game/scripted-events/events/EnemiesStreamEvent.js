const ROW_SLOT_COUNT = 10;
const ROW_SLOT_SPACING = 25;
const ROW_Y_RANDOM_OFFSET = 6;

function pickWeightedKey(chances) {
    const total = Object.values(chances).reduce((s, w) => s + w, 0);
    let r = Math.random() * total;
    for (const [key, weight] of Object.entries(chances)) {
        r -= weight;
        if (r < 0) return key;
    }
    return Object.keys(chances)[0];
}

/** Returns n distinct slot indices in [0, ROW_SLOT_COUNT), randomly ordered. */
function pickRandomSlots(n) {
    const slots = Array.from({ length: ROW_SLOT_COUNT }, (_, i) => i);
    for (let i = slots.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    return slots.slice(0, n);
}

class EnemiesStreamEvent {
    constructor(scene, enemyChances, newRowY, secondsPerRow, enemiesPerRow, scriptId, options = {}) {
        this.scene = scene;
        this.enemyChances = enemyChances;
        this.newRowY = newRowY;
        this.secondsPerRow = secondsPerRow;
        this.enemiesPerRow = enemiesPerRow;
        this.scriptId = scriptId;
        this.rowCenterX = options.rowCenterX ?? 180;
        this.duration = options.duration;
        this.playSpawnAnimation = options.playSpawnAnimation ?? false;

        this.timer = null;
        this.durationTimer = null;
        this.startTime = null;
    }

    execute() {
        this.scene.enemyManager.registerEnemiesStream(this);

        const delayMs = this.secondsPerRow * 1000;
        this.startTime = this.scene.time.now;

        this.timer = this.scene.time.addEvent({
            delay: delayMs,
            loop: true,
            callback: () => {
                if (this.duration != null && this.scene.time.now - this.startTime >= this.duration) {
                    this.stop();
                    return;
                }
                const n = Math.min(this.enemiesPerRow(), ROW_SLOT_COUNT);
                const slotIndices = pickRandomSlots(n);
                for (const slotIndex of slotIndices) {
                    const x = this.rowCenterX + (slotIndex - (ROW_SLOT_COUNT - 1) / 2) * ROW_SLOT_SPACING;
                    const y = this.newRowY + (Math.random() * 2 - 1) * ROW_Y_RANDOM_OFFSET;
                    const enemyType = pickWeightedKey(this.enemyChances);
                    this.scene.enemyManager.spawnEnemyAtPosition(x, y, enemyType, this.playSpawnAnimation, this.scriptId);
                }
            },
        });

        if (this.duration != null) {
            this.durationTimer = this.scene.time.delayedCall(this.duration, () => {
                this.stop();
            });
        }

        return Promise.resolve();
    }

    stop() {
        if (this.timer) {
            this.scene.time.removeEvent(this.timer);
            this.timer = null;
        }
        if (this.durationTimer) {
            this.scene.time.removeEvent(this.durationTimer);
            this.durationTimer = null;
        }
        this.scene.enemyManager.unregisterEnemiesStream(this);
    }
}

export { EnemiesStreamEvent };
