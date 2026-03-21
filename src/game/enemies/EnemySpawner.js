// -------------------------------------------------
// Enemy Spawner - Loads initial config from embedded assets, spawns at constant rate from top
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { getCommonAssetPath } from "../../config/skin-config.js";
import { gameConfig, versionsConfig } from "../../config/game-config.js";
import {
    ENEMY_FIRST_FORCED_SPAWN_CONFIG,
    ENEMY_SPAWN_SELECTION_CONFIG,
} from "../../config/enemy-config.js";

const DEFAULT_SPAWN_RATE_MS = 500;
const SPAWN_TOP_Y = 120;
const SPAWN_PADDING_X = -100; // at 0, this is left and right of screen, negative values mean zombies spawn outside the screen
const CENTER_SPAWN_HALF_RANGE_BY_ENEMY_TYPE = {
    Boss: 0,
    B: 150,
};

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
        this.startTimeMs = 0;
        this.activeRunElapsedMs = 0;
        this.lastElapsedSampleMs = 0;
        this.spawnedEnemyTypes = new Set();
    }

    async start() {
        this.stop();
        this.spawnedEnemyTypes.clear();

        if (gameConfig.disableEnemySpawning) {
            this.isActive = false;
            return;
        }

        const config = loadEnemySpawnConfigFromAssets();
        if (config && typeof config === "object" && !Array.isArray(config)) {
            for (const [enemyType, positions] of Object.entries(config)) {
                if (!Array.isArray(positions)) continue;
                for (const pos of positions) {
                    if (Array.isArray(pos) && pos.length >= 2) {
                        const [x, y] = pos;
                        this.scene.enemyManager.spawnEnemyAtPosition(x, y, enemyType, null);
                        this.spawnedEnemyTypes.add(enemyType);
                    }
                }
            }
        }

        this.isActive = true;
        this.startTimeMs = this.scene.time?.now ?? 0;
        this.activeRunElapsedMs = 0;
        this.lastElapsedSampleMs = this.startTimeMs;
        const delayMs = this.getSpawnIntervalForCurrentLevel();
        this.timer = this.scene.time.addEvent({
            delay: delayMs,
            loop: true,
            callback: () => this._spawnOneFromTop(),
        });
    }

    getRunElapsedSeconds() {
        this._updateActiveElapsedMs();
        return Math.max(0, this.activeRunElapsedMs / 1000);
    }

    getBoosterMenuShowCount() {
        const count = this.scene.boostersMenu?.boosterCardPickCount;
        return Number.isFinite(count) ? count : 0;
    }

    getCurrentProgressLevel() {
        return this.scene.punko?.getProgressLevel?.() ?? 0;
    }

    getCurrentSpawnLevel() {
        return Math.max(1, this.getCurrentProgressLevel() + 1);
    }

    isBossSpawnAllowed() {
        return versionsConfig.allowBossSpawn !== false;
    }

    getSpawnByLevelConfig(spawnLevel = this.getCurrentSpawnLevel()) {
        const spawnByLevel = versionsConfig.values?.enemies?.spawnByLevel;
        if (!spawnByLevel || typeof spawnByLevel !== "object") {
            return null;
        }

        const levelKeys = Object.keys(spawnByLevel)
            .map(key => Number(key))
            .filter(Number.isFinite)
            .sort((a, b) => a - b);
        if (levelKeys.length === 0) {
            return null;
        }

        let matchedLevel = levelKeys[0];
        for (const levelKey of levelKeys) {
            if (levelKey <= spawnLevel) {
                matchedLevel = levelKey;
            } else {
                break;
            }
        }

        return spawnByLevel[matchedLevel] ?? null;
    }

    getSpawnIntervalForCurrentLevel() {
        const levelConfig = this.getSpawnByLevelConfig();
        const configuredInterval = levelConfig?.spawnIntervalMs;
        return Number.isFinite(configuredInterval) && configuredInterval > 0
            ? configuredInterval
            : this.spawnRateMs;
    }

    getEnemySpeedMultiplierForCurrentLevel(enemyType = null) {
        const levelConfig = this.getSpawnByLevelConfig();
        const configuredGlobalMultiplier = levelConfig?.enemySpeedMultiplier;
        const globalMultiplier =
            Number.isFinite(configuredGlobalMultiplier) && configuredGlobalMultiplier > 0
                ? configuredGlobalMultiplier
                : 1;

        if (!enemyType) {
            return globalMultiplier;
        }

        const configuredEnemyMultiplier = levelConfig?.enemySpeedMultipliersByType?.[enemyType];
        const enemyMultiplier =
            Number.isFinite(configuredEnemyMultiplier) && configuredEnemyMultiplier > 0
                ? configuredEnemyMultiplier
                : 1;

        return globalMultiplier * enemyMultiplier;
    }

    getWeightedEligibleEnemyTypes() {
        const levelConfig = this.getSpawnByLevelConfig();
        const spawnWeightMultipliers = levelConfig?.spawnWeightMultipliers ?? null;
        const elapsedSeconds = this.getRunElapsedSeconds();
        const boosterMenuShows = this.getBoosterMenuShowCount();
        const weightedTypes = [];

        for (const [enemyType, config] of Object.entries(ENEMY_SPAWN_SELECTION_CONFIG)) {
            if (!config) continue;
            if (enemyType === "Boss" && !this.isBossSpawnAllowed()) continue;
            const minElapsedSeconds = config.minElapsedSeconds ?? 0;
            const minBoosterMenuShows = config.minBoosterMenuShows ?? 0;
            const baseWeight = config.weight ?? 0;
            const weightMultiplier = spawnWeightMultipliers?.[enemyType] ?? 1;
            const weight = baseWeight * weightMultiplier;

            if (elapsedSeconds < minElapsedSeconds) continue;
            if (boosterMenuShows < minBoosterMenuShows) continue;
            if (weight <= 0) continue;

            weightedTypes.push({ enemyType, weight });
        }

        return weightedTypes;
    }

    getFirstForcedEnemyType() {
        const elapsedSeconds = this.getRunElapsedSeconds();
        const boosterMenuShows = this.getBoosterMenuShowCount();

        for (const [enemyType, config] of Object.entries(ENEMY_FIRST_FORCED_SPAWN_CONFIG)) {
            if (!config?.enabled) continue;
            if (enemyType === "Boss" && !this.isBossSpawnAllowed()) continue;
            if (this.spawnedEnemyTypes.has(enemyType)) continue;

            const minElapsedSeconds = config.minElapsedSeconds ?? 0;
            const minBoosterMenuShows = config.minBoosterMenuShows ?? 0;
            if (elapsedSeconds < minElapsedSeconds) continue;
            if (boosterMenuShows < minBoosterMenuShows) continue;

            return enemyType;
        }

        return null;
    }

    getEnemyType() {
        const forcedEnemyType = this.getFirstForcedEnemyType();
        if (forcedEnemyType) {
            return forcedEnemyType;
        }

        const weightedTypes = this.getWeightedEligibleEnemyTypes();
        if (weightedTypes.length === 0) {
            return "M";
        }

        const totalWeight = weightedTypes.reduce((sum, entry) => sum + entry.weight, 0);
        let random = Math.random() * totalWeight;
        for (const entry of weightedTypes) {
            random -= entry.weight;
            if (random <= 0) {
                return entry.enemyType;
            }
        }

        return weightedTypes[weightedTypes.length - 1].enemyType;
    }

    /**
     * Spawn one enemy at the top of the game (random X, fixed Y).
     */
    _spawnOneFromTop() {
        if (gameConfig.disableEnemySpawning) return;
        this._updateActiveElapsedMs();
        if (this.scene.isPaused) return;
        const currentInterval = this.getSpawnIntervalForCurrentLevel();
        if (this.timer && this.timer.delay !== currentInterval) {
            this.timer.delay = currentInterval;
        }
        const enemyType = this.getEnemyType();
        const x = this.getSpawnXForEnemyType(enemyType);
        const y = SPAWN_TOP_Y;
        this.scene.enemyManager.spawnEnemyAtPosition(x, y, enemyType, null);
        this.spawnedEnemyTypes.add(enemyType);
    }

    /**
     * Accumulate elapsed run time only while gameplay is active (not paused).
     */
    _updateActiveElapsedMs() {
        const nowMs = this.scene.time?.now ?? 0;
        if (!Number.isFinite(this.lastElapsedSampleMs) || this.lastElapsedSampleMs <= 0) {
            this.lastElapsedSampleMs = nowMs;
            return;
        }

        const deltaMs = Math.max(0, nowMs - this.lastElapsedSampleMs);
        if (!this.scene.isPaused) {
            this.activeRunElapsedMs += deltaMs;
        }
        this.lastElapsedSampleMs = nowMs;
    }

    /**
     * Get spawn X for enemy type.
     * - Boss spawns near center +/- 60 px.
     * - Buckethead (B) spawns near center +/- 150 px.
     * - Other enemies use full-width random spawn with padding.
     * @param {string} enemyType
     * @returns {number}
     */
    getSpawnXForEnemyType(enemyType) {
        const centerHalfRange = CENTER_SPAWN_HALF_RANGE_BY_ENEMY_TYPE[enemyType];
        if (Number.isFinite(centerHalfRange)) {
            const centerX = screenUtils.getDesignWidth() / 2;
            const randomOffset = (Math.random() * 2 - 1) * centerHalfRange;
            return centerX + randomOffset;
        }

        const minX = SPAWN_PADDING_X;
        const maxX = screenUtils.getDesignWidth() - SPAWN_PADDING_X;
        return minX + Math.random() * (maxX - minX);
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
