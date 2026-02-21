// -------------------------------------------------
// Card Effects Coordinator - Coordinates magic shield manager
// -------------------------------------------------

import { MagicShieldManager } from "./spells/MagicShieldManager.js";

export class CardEffectsCoordinator {
    constructor(scene) {
        this.scene = scene;
        this.magicShieldManager = new MagicShieldManager(scene);
    }

    /**
     * Get active magic shield instance, or null
     * @returns {MagicShield|null}
     */
    getActiveMagicShield() {
        return this.magicShieldManager.getActiveShield();
    }

    /**
     * Pause all card effect spine animations
     */
    pauseSpineAnimations() {
        this.magicShieldManager.pauseSpineAnimations();
    }

    /**
     * Resume all card effect spine animations
     */
    resumeSpineAnimations() {
        this.magicShieldManager.resumeSpineAnimations();
    }

    /**
     * Update all card effects
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        this.magicShieldManager.update(delta);
    }

    /**
     * Clear all card effects
     */
    clear() {
        this.magicShieldManager.clear();
    }

    /**
     * Destroy the coordinator and clean up
     */
    destroy() {
        this.magicShieldManager.destroy();
    }
}
