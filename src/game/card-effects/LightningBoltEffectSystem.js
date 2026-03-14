// -------------------------------------------------
// Lightning Bolt Effect System - Runtime system for random lightning strikes.
// -------------------------------------------------

import { CardId } from "../../config/enums.js";
import { getCardLevelConfig } from "../../config/card-data.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { LightningBolt } from "./LightningBolt.js";

const AUTO_STRIKE_INTERVAL_MS = 5000;
const DEFAULT_STRIKE_RADIUS = 45;
const STRIKE_SCREEN_MARGIN = 20;

export class LightningBoltEffectSystem {
    constructor(scene) {
        this.scene = scene;
        this.cardId = CardId.LightningBolt;
        this.enabled = false;
        this.starCount = 1;
        this.timerMs = 0;
        this.strikes = [];
    }

    handleCardSelected(cardId, metadata = {}) {
        if (cardId !== this.cardId) return;

        this.enabled = true;
        this.starCount = Math.max(1, Math.min(3, metadata.starCount ?? 1));
        this.spawnStrike();
        this.timerMs = 0;
    }

    getStrikeRadiusForLevel() {
        const levelConfig = getCardLevelConfig(CardId.LightningBolt, this.starCount) ?? {};
        return Math.max(1, levelConfig.radius ?? levelConfig.damage ?? DEFAULT_STRIKE_RADIUS);
    }

    getRandomStrikePoint() {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();
        return {
            x: STRIKE_SCREEN_MARGIN + Math.random() * Math.max(1, width - STRIKE_SCREEN_MARGIN * 2),
            y: STRIKE_SCREEN_MARGIN + Math.random() * Math.max(1, height - STRIKE_SCREEN_MARGIN * 2),
        };
    }

    spawnStrike() {
        const point = this.getRandomStrikePoint();
        const strike = new LightningBolt(this.scene, screenUtils.getDesignWidth() / 2, screenUtils.getDesignHeight() / 2, {
            starCount: this.starCount,
            radius: this.getStrikeRadiusForLevel(),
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
