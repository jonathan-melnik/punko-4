// -------------------------------------------------
// Snowball Effect System - Runtime system for Snowball card projectiles.
// -------------------------------------------------

import { CardId } from "../../config/enums.js";
import { Snowball } from "./Snowball.js";
import { screenUtils } from "../../utils/screen-utils.js";

export class SnowballEffectSystem {
    constructor(scene) {
        this.scene = scene;
        this.cardId = CardId.Snowball;
        this.enabled = false;
        this.starCount = 1;
        this.projectiles = [];
    }

    handleCardSelected(cardId, metadata = {}) {
        if (cardId !== this.cardId) return;

        this.enabled = true;
        this.starCount = Math.max(1, Math.min(3, metadata.starCount ?? 1));

        if (this.projectiles.length === 0) {
            this.spawnSnowball();
            return;
        }

        this.projectiles.forEach(projectile => {
            if (typeof projectile.setStarCount === "function") {
                projectile.setStarCount(this.starCount);
            }
        });
    }

    spawnSnowball() {
        const snowball = new Snowball(
            this.scene,
            screenUtils.getDesignCenterX(),
            screenUtils.getDesignCenterY(),
            this.starCount
        );
        snowball.create();
        this.projectiles.push(snowball);
    }

    update(delta) {
        if (!this.enabled) return;

        if (this.projectiles.length === 0) {
            this.spawnSnowball();
        }

        this.projectiles.forEach(projectile => {
            if (projectile.isActive) projectile.update(delta);
        });
        this.projectiles = this.projectiles.filter(projectile => !projectile.shouldRemove());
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
