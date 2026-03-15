// -------------------------------------------------
// Volley Of Arrows Effect System - Runtime system for random volley strikes.
// -------------------------------------------------

import { CardId } from "../../config/enums.js";
import { getCardLevelConfig } from "../../config/card-data.js";
import { getSpellDamageByLevel } from "../../config/damage-config.js";
import { gameConfig } from "../../config/game-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { VolleyOfArrows } from "./VolleyOfArrows.js";

const AUTO_VOLLEY_INTERVAL_MS = 2000;
const USE_RANDOM_POSITIONING = true;
const MIN_STRIKE_Y = 150;
const SCREEN_MARGIN_X = 20;
const LOWER_BASE_MARGIN = 20;
const FIRST_VOLLEY_CENTER_ENEMY_HALF_WIDTH = 50;
const ENEMY_TARGET_X_SPREAD = 8;
const ENEMY_TARGET_BELOW_Y_MIN = 6;
const ENEMY_TARGET_BELOW_Y_MAX = 14;
const FORCED_HIT_SEQUENCE_LEVEL_KEY = "forcedHitSequence";
const GUARANTEED_MISS_MAX_ATTEMPTS = 40;
const DEFAULT_VOLLEY_DAMAGE = getSpellDamageByLevel(CardId.VolleyOfArrows, 1);

export class VolleyOfArrowsEffectSystem {
    constructor(scene) {
        this.scene = scene;
        this.cardId = CardId.VolleyOfArrows;
        this.enabled = false;
        this.starCount = 1;
        this.timerMs = 0;
        this.strikes = [];
        this.firstVolleyPending = false;
        this.forcedHitSequence = [];
    }

    handleCardSelected(cardId, metadata = {}) {
        if (cardId !== this.cardId) return;

        this.enabled = true;
        this.starCount = Math.max(1, Math.min(4, metadata.starCount ?? 1));
        this.firstVolleyPending = true;
        this.resetForcedHitSequence();
        this.spawnVolleyBatch();
        this.timerMs = 0;
    }

    getLevelConfig() {
        return getCardLevelConfig(CardId.VolleyOfArrows, this.starCount) ?? {};
    }

    getArrowCountForLevel() {
        const levelConfig = this.getLevelConfig();
        return Math.max(1, Math.floor(levelConfig.arrows ?? 1));
    }

    getVolleyIntervalMs() {
        const levelConfig = this.getLevelConfig();
        return Math.max(50, Math.floor(levelConfig.fireIntervalMs ?? AUTO_VOLLEY_INTERVAL_MS));
    }

    getStrikeDamageForLevel() {
        const levelConfig = this.getLevelConfig();
        return Math.max(1, levelConfig.damage ?? DEFAULT_VOLLEY_DAMAGE);
    }

    resetForcedHitSequence() {
        const levelConfig = this.getLevelConfig();
        const configuredSequence = levelConfig[FORCED_HIT_SEQUENCE_LEVEL_KEY];
        if (!Array.isArray(configuredSequence)) {
            this.forcedHitSequence = [];
            return;
        }

        this.forcedHitSequence = configuredSequence.filter(value => typeof value === "boolean");
    }

    consumeForcedHitResult() {
        if (this.forcedHitSequence.length === 0) return null;
        return this.forcedHitSequence.shift();
    }

    clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    getSpawnBounds() {
        const width = screenUtils.getDesignWidth();
        const maxYFromBase = (gameConfig.enemyAttackLineY ?? screenUtils.getDesignHeight()) - LOWER_BASE_MARGIN;
        const minY = MIN_STRIKE_Y;
        const maxY = Math.max(minY, maxYFromBase);
        return {
            minX: SCREEN_MARGIN_X,
            maxX: Math.max(SCREEN_MARGIN_X, width - SCREEN_MARGIN_X),
            minY,
            maxY,
        };
    }

    getEnemyCandidates(bounds) {
        const enemies = this.scene.enemyManager?.getEnemies?.() ?? [];
        return enemies.filter(enemy => {
            if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) return false;
            const x = enemy.spine.x;
            const y = enemy.spine.y;
            return x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY;
        });
    }

    getStrikePointNearEnemy(enemy, bounds) {
        const xOffset = (Math.random() * 2 - 1) * ENEMY_TARGET_X_SPREAD;
        const yOffset = ENEMY_TARGET_BELOW_Y_MIN + Math.random() * (ENEMY_TARGET_BELOW_Y_MAX - ENEMY_TARGET_BELOW_Y_MIN);
        return {
            x: this.clamp(enemy.spine.x + xOffset, bounds.minX, bounds.maxX),
            y: this.clamp(enemy.spine.y + yOffset, bounds.minY, bounds.maxY),
        };
    }

    getStrikePointOnEnemy(enemy, bounds) {
        return {
            x: this.clamp(enemy.spine.x, bounds.minX, bounds.maxX),
            y: this.clamp(enemy.spine.y, bounds.minY, bounds.maxY),
        };
    }

    getEnemyAnchoredStrikePoint() {
        const bounds = this.getSpawnBounds();
        const candidates = this.getEnemyCandidates(bounds);
        if (candidates.length === 0) {
            const centerX = screenUtils.getDesignCenterX();
            return { x: centerX, y: bounds.minY };
        }

        const targetEnemy = candidates[Math.floor(Math.random() * candidates.length)];
        return this.getStrikePointNearEnemy(targetEnemy, bounds);
    }

    getRandomStrikePoint() {
        const bounds = this.getSpawnBounds();
        return {
            x: bounds.minX + Math.random() * (bounds.maxX - bounds.minX),
            y: bounds.minY + Math.random() * (bounds.maxY - bounds.minY),
        };
    }

    getEnemyHitRadius(enemy) {
        if (typeof enemy.getHitRadius === "function") {
            return Math.max(0, enemy.getHitRadius());
        }
        if (typeof enemy.hitRadius === "number") {
            return Math.max(0, enemy.hitRadius);
        }
        if (enemy.walkArea?.width) {
            return Math.max(0, enemy.walkArea.width / 2);
        }
        return 0;
    }

    doesPointHitEnemy(point, enemy, strikeRadius) {
        if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) return false;
        const enemyHitRadius = this.getEnemyHitRadius(enemy);
        const distance = Math.hypot(enemy.spine.x - point.x, enemy.spine.y - point.y);
        return distance <= strikeRadius + enemyHitRadius;
    }

    doesPointHitAnyEnemy(point, strikeRadius) {
        const enemies = this.scene.enemyManager?.getEnemies?.() ?? [];
        return enemies.some(enemy => this.doesPointHitEnemy(point, enemy, strikeRadius));
    }

    getGuaranteedMissStrikePoint(strikeRadius) {
        const bounds = this.getSpawnBounds();
        for (let i = 0; i < GUARANTEED_MISS_MAX_ATTEMPTS; i += 1) {
            const point = {
                x: bounds.minX + Math.random() * (bounds.maxX - bounds.minX),
                y: bounds.minY + Math.random() * (bounds.maxY - bounds.minY),
            };
            if (!this.doesPointHitAnyEnemy(point, strikeRadius)) {
                return point;
            }
        }
        return this.getRandomStrikePoint();
    }

    getForcedHitStrikePoint(useCenterTargeting) {
        const bounds = this.getSpawnBounds();
        if (useCenterTargeting) {
            const centerX = screenUtils.getDesignCenterX();
            const centeredCandidates = this.getEnemyCandidates(bounds).filter(enemy => {
                return Math.abs(enemy.spine.x - centerX) <= FIRST_VOLLEY_CENTER_ENEMY_HALF_WIDTH && enemy.spine.y >= MIN_STRIKE_Y;
            });
            if (centeredCandidates.length > 0) {
                const targetEnemy = centeredCandidates[Math.floor(Math.random() * centeredCandidates.length)];
                return this.getStrikePointOnEnemy(targetEnemy, bounds);
            }
        }

        const candidates = this.getEnemyCandidates(bounds);
        if (candidates.length === 0) return this.getRandomStrikePoint();
        const targetEnemy = candidates[Math.floor(Math.random() * candidates.length)];
        return this.getStrikePointOnEnemy(targetEnemy, bounds);
    }

    getFirstVolleyEnemyAnchoredStrikePoint() {
        const bounds = this.getSpawnBounds();
        const centerX = screenUtils.getDesignCenterX();
        const centeredCandidates = this.getEnemyCandidates(bounds).filter(enemy => {
            return Math.abs(enemy.spine.x - centerX) <= FIRST_VOLLEY_CENTER_ENEMY_HALF_WIDTH && enemy.spine.y >= MIN_STRIKE_Y;
        });

        if (centeredCandidates.length > 0) {
            const targetEnemy = centeredCandidates[Math.floor(Math.random() * centeredCandidates.length)];
            return this.getStrikePointNearEnemy(targetEnemy, bounds);
        }

        return this.getEnemyAnchoredStrikePoint();
    }

    spawnVolleyBatch() {
        const count = this.getArrowCountForLevel();
        const levelConfig = this.getLevelConfig();
        const strikeRadius = Math.max(1, levelConfig.strikeRadius ?? 30);
        const strikeDamage = this.getStrikeDamageForLevel();
        const skinName = levelConfig.skinName ?? null;
        const useCenterTargeting = this.firstVolleyPending;
        this.firstVolleyPending = false;
        for (let i = 0; i < count; i += 1) {
            const forcedHitResult = this.consumeForcedHitResult();
            let point;
            if (forcedHitResult === true) {
                point = this.getForcedHitStrikePoint(useCenterTargeting);
            } else if (forcedHitResult === false) {
                point = this.getGuaranteedMissStrikePoint(strikeRadius);
            } else {
                point = USE_RANDOM_POSITIONING
                    ? this.getRandomStrikePoint()
                    : useCenterTargeting
                        ? this.getFirstVolleyEnemyAnchoredStrikePoint()
                        : this.getEnemyAnchoredStrikePoint();
            }
            const strike = new VolleyOfArrows(this.scene, point.x, point.y, {
                starCount: this.starCount,
                radius: strikeRadius,
                damage: strikeDamage,
                skinName,
            });
            strike.create();
            this.strikes.push(strike);
        }
    }

    updateSpawner(delta) {
        if (!this.enabled) return;

        const intervalMs = this.getVolleyIntervalMs();
        this.timerMs += delta;
        if (this.timerMs < intervalMs) return;
        this.timerMs -= intervalMs;
        this.spawnVolleyBatch();
    }

    updateStrikes() {
        this.strikes.forEach(strike => {
            if (strike.isActive) strike.update();
        });
        this.strikes = this.strikes.filter(strike => !strike.shouldRemove());
    }

    update(delta) {
        this.updateSpawner(delta);
        this.updateStrikes();
    }

    pauseSpineAnimations() {
        this.strikes.forEach(strike => {
            if (strike?.spine?.animationState) {
                strike.spine.animationState.timeScale = 0;
            }
        });
    }

    resumeSpineAnimations() {
        this.strikes.forEach(strike => {
            if (strike?.spine?.animationState) {
                strike.spine.animationState.timeScale = 1;
            }
        });
    }

    clear() {
        this.strikes.forEach(strike => strike.destroy());
        this.strikes = [];
    }

    destroy() {
        this.clear();
    }
}
