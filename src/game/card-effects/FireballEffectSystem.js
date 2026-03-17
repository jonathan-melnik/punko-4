// -------------------------------------------------
// Fireball Effect System - Runtime system for Fireball card projectiles.
// -------------------------------------------------

import { CardId } from "../../config/enums.js";
import { getCardLevelConfig } from "../../config/card-data.js";
import { getSpellDamageByLevel } from "../../config/damage-config.js";
import { versionsConfig } from "../../config/game-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { Fireball } from "./Fireball.js";
import { soundManager } from "../../managers/sound-manager.js";

const AUTO_PROJECTILE_INTERVAL_MS = 5000;
const MIN_X_SPACING = 50;
const FIREBALL_SPAWN_Y_OFFSET = 40;
const FIRST_FIREBALL_CENTER_OFFSET = 80;
const DEFAULT_FIREBALL_DAMAGE = getSpellDamageByLevel(CardId.Fireball, 1);
const FIREBALL_SCALE_BY_LEVEL = {
    1: 1,
    2: 2,
    3: 3,
};
const FIREBALL_SKIN_BY_LEVEL = {
    1: "Mini",
    2: "Normal",
    3: "Mega",
};

export class FireballEffectSystem {
    constructor(scene) {
        this.scene = scene;
        this.cardId = CardId.Fireball;
        this.enabled = false;
        this.starCount = 1;
        this.timerMs = 0;
        this.projectiles = [];
    }

    handleCardSelected(cardId, metadata = {}) {
        if (cardId !== this.cardId) return;

        this.enabled = true;
        this.starCount = Math.max(1, Math.min(3, metadata.starCount ?? 1));
        // Only level 1 should spawn instantly when selected.
        // Higher levels should wait for the natural cooldown timer.
        if (this.starCount === 1) {
            this.spawnFireballBatch();
            this.timerMs = 0;
        }
    }

    getFireballCountForLevel() {
        if (versionsConfig.useFireballScaleLevelUp) {
            return 1;
        }
        const levelConfig = getCardLevelConfig(CardId.Fireball, this.starCount) ?? {};
        return Math.max(1, Math.floor(levelConfig.fireballs ?? 1));
    }

    getFireballScaleForLevel() {
        if (!versionsConfig.useFireballScaleLevelUp) {
            return 1;
        }
        return FIREBALL_SCALE_BY_LEVEL[this.starCount] ?? 1;
    }

    getFireballSkinForLevel() {
        if (!versionsConfig.useFireballScaleLevelUp) {
            return "Mini";
        }
        return FIREBALL_SKIN_BY_LEVEL[this.starCount] ?? "Mini";
    }

    getFireballVisualScaleForLevel() {
        if (!versionsConfig.useFireballScaleLevelUp) {
            return 1;
        }
        const configuredScale = versionsConfig.fireballVisualScaleByLevel?.[this.starCount];
        if (Number.isFinite(configuredScale)) {
            return Math.max(0.1, configuredScale);
        }
        return 1;
    }

    getFireballDamageForLevel() {
        const levelConfig = getCardLevelConfig(CardId.Fireball, this.starCount) ?? {};
        return Math.max(1, levelConfig.damage ?? DEFAULT_FIREBALL_DAMAGE);
    }

    pickSpawnXs(count) {
        const width = screenUtils.getDesignWidth();
        const selectedXs = [];
        const centerX = width / 2;

        if (count > 0) {
            const minFirstX = centerX - FIRST_FIREBALL_CENTER_OFFSET;
            const maxFirstX = centerX + FIRST_FIREBALL_CENTER_OFFSET;
            const firstX = Math.max(
                0,
                Math.min(width, minFirstX + Math.random() * (maxFirstX - minFirstX))
            );
            selectedXs.push(firstX);
        }

        for (let index = selectedXs.length; index < count; index += 1) {
            let picked = null;
            for (let attempt = 0; attempt < 64; attempt += 1) {
                const candidate = Math.random() * width;
                const valid = selectedXs.every(x => Math.abs(candidate - x) >= MIN_X_SPACING);
                if (valid) {
                    picked = candidate;
                    break;
                }
            }

            if (picked == null) {
                picked = Math.random() * width;
            }

            selectedXs.push(picked);
        }

        return selectedXs;
    }

    spawnFireballBatch() {
        const y = screenUtils.getDesignHeight() + FIREBALL_SPAWN_Y_OFFSET;
        const count = this.getFireballCountForLevel();
        const areaScale = this.getFireballScaleForLevel();
        const visualScale = this.getFireballVisualScaleForLevel();
        const skinName = this.getFireballSkinForLevel();
        const damage = this.getFireballDamageForLevel();
        const spawnXs = this.pickSpawnXs(count);
        spawnXs.forEach(x => {
            const fireball = new Fireball(this.scene, x, y, {
                starCount: this.starCount,
                damage,
                visualScale,
                areaScale,
                skinName,
            });
            fireball.create();
            this.projectiles.push(fireball);
        });
        soundManager.playSoundDelayed("sfx/fireball/launch-1", 250);

    }

    updateSpawner(delta) {
        if (!this.enabled) return;

        this.timerMs += delta;
        if (this.timerMs < AUTO_PROJECTILE_INTERVAL_MS) return;
        this.timerMs = 0;
        this.spawnFireballBatch();
    }

    updateProjectiles(delta) {
        this.projectiles.forEach(projectile => {
            if (projectile.isActive) projectile.update(delta);
        });
        this.projectiles = this.projectiles.filter(projectile => !projectile.shouldRemove());
    }

    update(delta) {
        this.updateSpawner(delta);
        this.updateProjectiles(delta);
    }

    hasActiveProjectilesOnScreen() {
        return this.projectiles.some(projectile => projectile?.isActive);
    }

    pauseSpineAnimations() {
        this.projectiles.forEach(projectile => {
            if (projectile?.spine?.animationState) {
                projectile.spine.animationState.timeScale = 0;
            }
        });
    }

    resumeSpineAnimations() {
        this.projectiles.forEach(projectile => {
            if (projectile?.spine?.animationState) {
                projectile.spine.animationState.timeScale = 1;
            }
        });
    }

    clear() {
        this.projectiles.forEach(projectile => projectile.destroy());
        this.projectiles = [];
    }

    destroy() {
        this.clear();
    }
}
