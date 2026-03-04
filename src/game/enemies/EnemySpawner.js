// -------------------------------------------------
// Enemy Spawner - Loads initial config from embedded assets, spawns at constant rate from top
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { getCommonAssetPath } from "../../config/skin-config.js";

const DEFAULT_SPAWN_RATE_MS = 500;
const SPAWN_TOP_Y = 100;
const SPAWN_PADDING_X = -100; // at 0, this is left and right of screen, negative values mean zombies spawn outside the screen

/** Asset key for enemy spawn config (embedded like other assets for single-HTML playable). */
export const ENEMY_SPAWN_CONFIG_ASSET_KEY = getCommonAssetPath("data/enemy-spawn-config.json");

/**
 * Load compact config from window.assets (embedded base64). Returns {} if not present.
 * @returns {Object} Config object keyed by enemy type, values = arrays of [x, y]
 */
export function loadEnemySpawnConfigFromAssets() {
    if (typeof window === "undefined" || !window.assets) return {};
    const asset = window.assets[ENEMY_SPAWN_CONFIG_ASSET_KEY];
    if (!asset || !asset.data) return {};
    try {
        const json = JSON.parse(atob(asset.data));
        return json && typeof json === "object" && !Array.isArray(json) ? json : {};
    } catch (e) {
        console.warn("EnemySpawner: failed to parse config from assets:", e);
        return {};
    }
}

export class EnemySpawner {
    constructor(scene) {
        this.scene = scene;
        this.spawnRateMs = DEFAULT_SPAWN_RATE_MS;
        this.timer = null;
        this.isActive = false;
    }

    async start() {
        this.stop();

        const config = loadEnemySpawnConfigFromAssets();
        if (config && typeof config === "object" && !Array.isArray(config)) {
            for (const [enemyType, positions] of Object.entries(config)) {
                if (!Array.isArray(positions)) continue;
                for (const pos of positions) {
                    if (Array.isArray(pos) && pos.length >= 2) {
                        const [x, y] = pos;
                        this.scene.enemyManager.spawnEnemyAtPosition(x, y, enemyType, false, null);
                    }
                }
            }
        }

        this.isActive = true;
        const delayMs = this.spawnRateMs;
        this.timer = this.scene.time.addEvent({
            delay: delayMs,
            loop: true,
            callback: () => this._spawnOneFromTop(),
        });
    }

    getEnemyType() {
        const types = ["M", "F"];
        return types[Math.floor(Math.random() * types.length)];
    }

    /**
     * Spawn one enemy at the top of the game (random X, fixed Y).
     */
    _spawnOneFromTop() {
        if (this.scene.isPaused) return;
        const minX = SPAWN_PADDING_X;
        const maxX = screenUtils.getDesignWidth() - SPAWN_PADDING_X;
        const x = minX + Math.random() * (maxX - minX);
        const y = SPAWN_TOP_Y;
        this.scene.enemyManager.spawnEnemyAtPosition(x, y, this.getEnemyType(), false, null);
    }

    /**
     * Set spawn interval in milliseconds. Takes effect on next tick if already running.
     * @param {number} intervalMs
     */
    setSpawnRate(intervalMs) {
        this.spawnRateMs = intervalMs;
        if (this.isActive && this.timer) {
            this.timer.delay = intervalMs;
            this.timer.reset();
        }
    }

    /**
     * Stop the spawner (removes timer, does not clear already-spawned enemies).
     */
    stop() {
        if (this.timer) {
            this.scene.time.removeEvent(this.timer);
            this.timer = null;
        }
        this.isActive = false;
    }
}
