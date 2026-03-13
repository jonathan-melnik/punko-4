// -------------------------------------------------
// Card Effects Coordinator - Handles persistent booster effects.
// -------------------------------------------------

import { CardId } from "../../config/enums.js";
import { eventBus, events } from "../eventBus.js";
import { Fireball } from "./Fireball.js";
import { Snowball } from "./Snowball.js";

const AUTO_PROJECTILE_INTERVAL_MS = 5000;

export class CardEffectsCoordinator {
    constructor(scene) {
        this.scene = scene;

        this.activeEffects = {
            [CardId.Fireball]: { enabled: false, starCount: 1, timerMs: 0 },
            [CardId.Snowball]: { enabled: false, starCount: 1, timerMs: 0 },
        };

        this.fireballs = [];
        this.snowballs = [];

        this.onCardSelected = (cardId, metadata = {}) => {
            if (cardId !== CardId.Fireball && cardId !== CardId.Snowball) {
                return;
            }
            const effectState = this.activeEffects[cardId];
            if (!effectState) return;
            effectState.enabled = true;
            effectState.starCount = Math.max(1, Math.min(3, metadata.starCount ?? 1));
            effectState.timerMs = 0;
        };

        eventBus.on(events.boostersMenu.cardSelected, this.onCardSelected);
    }

    spawnProjectile(cardId, starCount) {
        const punkoPos = this.scene.punko?.getPosition?.();
        if (!punkoPos) return;

        if (cardId === CardId.Fireball) {
            const fireball = new Fireball(this.scene, punkoPos.x, punkoPos.y, starCount);
            fireball.create();
            this.fireballs.push(fireball);
            return;
        }

        if (cardId === CardId.Snowball) {
            const snowball = new Snowball(this.scene, punkoPos.x, punkoPos.y, starCount);
            snowball.create();
            this.snowballs.push(snowball);
        }
    }

    /**
     * Pause all card effect spine animations
     */
    pauseSpineAnimations() {
        this.fireballs.forEach(projectile => {
            if (projectile?.spine?.animationState) {
                projectile.spine.animationState.timeScale = 0;
            }
        });
        this.snowballs.forEach(projectile => {
            if (projectile?.spine?.animationState) {
                projectile.spine.animationState.timeScale = 0;
            }
        });
    }

    /**
     * Resume all card effect spine animations
     */
    resumeSpineAnimations() {
        this.fireballs.forEach(projectile => {
            if (projectile?.spine?.animationState) {
                projectile.spine.animationState.timeScale = 1;
            }
        });
        this.snowballs.forEach(projectile => {
            if (projectile?.spine?.animationState) {
                projectile.spine.animationState.timeScale = 1;
            }
        });
    }

    updateEffectSpawner(delta, cardId) {
        const effectState = this.activeEffects[cardId];
        if (!effectState?.enabled) return;
        effectState.timerMs += delta;
        if (effectState.timerMs < AUTO_PROJECTILE_INTERVAL_MS) return;
        effectState.timerMs = 0;
        this.spawnProjectile(cardId, effectState.starCount);
    }

    updateProjectiles(delta, list) {
        list.forEach(projectile => {
            if (projectile.isActive) projectile.update(delta);
        });
        return list.filter(projectile => !projectile.shouldRemove());
    }

    /**
     * Update all card effects
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        this.updateEffectSpawner(delta, CardId.Fireball);
        this.updateEffectSpawner(delta, CardId.Snowball);

        this.fireballs = this.updateProjectiles(delta, this.fireballs);
        this.snowballs = this.updateProjectiles(delta, this.snowballs);
    }

    hasActiveFireballsOnScreen() {
        return this.fireballs.some(projectile => projectile?.isActive);
    }

    /**
     * Clear all card effects
     */
    clear() {
        this.fireballs.forEach(projectile => projectile.destroy());
        this.snowballs.forEach(projectile => projectile.destroy());
        this.fireballs = [];
        this.snowballs = [];
    }

    /**
     * Destroy the coordinator and clean up
     */
    destroy() {
        eventBus.removeListener(events.boostersMenu.cardSelected, this.onCardSelected);
        this.clear();
    }
}
