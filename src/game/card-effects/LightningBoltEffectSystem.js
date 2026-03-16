// -------------------------------------------------
// Lightning Bolt Effect System - Runtime system for random lightning strikes.
// -------------------------------------------------

import { CardId } from "../../config/enums.js";
import { getCardLevelConfig } from "../../config/card-data.js";
import { getSpellDamageByLevel } from "../../config/damage-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { LightningBolt } from "./LightningBolt.js";

const AUTO_STRIKE_INTERVAL_MS = 5000;
const DEFAULT_STRIKE_RADIUS = 45;
const DEFAULT_LIGHTNING_DAMAGE = getSpellDamageByLevel(CardId.LightningBolt, 1);
const STRIKE_SCREEN_MARGIN = 20;
const MIN_ENEMY_STRIKE_Y = 150;
const FIRST_STRIKE_MIN_ENEMY_STRIKE_Y = 300;
const STRIKE_ENEMY_OFFSET_RADIUS = 14;

export class LightningBoltEffectSystem {
    constructor(scene) {
        this.scene = scene;
        this.cardId = CardId.LightningBolt;
        this.enabled = false;
        this.starCount = 1;
        this.timerMs = 0;
        this.strikes = [];
        this.firstStrikePending = false;
    }

    handleCardSelected(cardId, metadata = {}) {
        if (cardId !== this.cardId) return;

        const wasAlreadyEnabled = this.enabled;
        this.enabled = true;
        this.starCount = Math.max(1, Math.min(3, metadata.starCount ?? 1));

        if (!wasAlreadyEnabled) {
            this.firstStrikePending = true;
            this.spawnStrike();
            this.timerMs = 0;
        }
    }

    getStrikeRadiusForLevel() {
        const levelConfig = getCardLevelConfig(CardId.LightningBolt, this.starCount) ?? {};
        return Math.max(1, levelConfig.radius ?? DEFAULT_STRIKE_RADIUS);
    }

    getStrikeDamageForLevel() {
        const levelConfig = getCardLevelConfig(CardId.LightningBolt, this.starCount) ?? {};
        return Math.max(1, levelConfig.damage ?? DEFAULT_LIGHTNING_DAMAGE);
    }

    getRandomStrikePoint(minEnemyStrikeY = MIN_ENEMY_STRIKE_Y) {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();

        const enemies = this.scene.enemyManager?.getEnemies?.() ?? [];
        const strikeCandidates = enemies.filter(enemy => {
            if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) return false;
            const x = enemy.spine.x;
            const y = enemy.spine.y;
            return x >= 0 && x <= width && y >= minEnemyStrikeY && y <= height;
        });

        if (strikeCandidates.length > 0) {
            const targetEnemy = strikeCandidates[Math.floor(Math.random() * strikeCandidates.length)];
            const angle = Math.random() * Math.PI * 2;
            const distance = Math.sqrt(Math.random()) * STRIKE_ENEMY_OFFSET_RADIUS;
            const offsetX = Math.cos(angle) * distance;
            const offsetY = Math.sin(angle) * distance;
            return {
                x: this.clamp(targetEnemy.spine.x + offsetX, STRIKE_SCREEN_MARGIN, width - STRIKE_SCREEN_MARGIN),
                y: this.clamp(targetEnemy.spine.y + offsetY, minEnemyStrikeY, height - STRIKE_SCREEN_MARGIN),
            };
        }

        return {
            x: STRIKE_SCREEN_MARGIN + Math.random() * Math.max(1, width - STRIKE_SCREEN_MARGIN * 2),
            y: minEnemyStrikeY + Math.random() * Math.max(1, height - minEnemyStrikeY - STRIKE_SCREEN_MARGIN),
        };
    }

    clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    spawnStrike() {
        const minEnemyStrikeY = this.firstStrikePending ? FIRST_STRIKE_MIN_ENEMY_STRIKE_Y : MIN_ENEMY_STRIKE_Y;
        const point = this.getRandomStrikePoint(minEnemyStrikeY);
        this.firstStrikePending = false;
        const strike = new LightningBolt(this.scene, point.x, point.y, {
            starCount: this.starCount,
            radius: this.getStrikeRadiusForLevel(),
            damage: this.getStrikeDamageForLevel(),
        });
        strike.create();
        this.strikes.push(strike);
    }

    updateSpawner(delta) {
        if (!this.enabled) return;

        this.timerMs += delta;
        if (this.timerMs < AUTO_STRIKE_INTERVAL_MS) return;
        this.timerMs = 0;
        this.spawnStrike();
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
