// -------------------------------------------------
// Card Effects Coordinator - Coordinates volley of arrows managers
// -------------------------------------------------

import { VolleyOfArrowsManager } from "./spells/VolleyOfArrowsManager.js";
import { MagicShieldManager } from "./spells/MagicShieldManager.js";

export class CardEffectsCoordinator {
    constructor(scene) {
        this.scene = scene;
        this.volleyOfArrowsManager = new VolleyOfArrowsManager(scene);
        this.magicShieldManager = new MagicShieldManager(scene);
    }

    /**
     * Add a volley of arrows to the manager
     * @param {VolleyOfArrows} volleyOfArrows - The volley of arrows instance to add
     * @returns {VolleyOfArrows} The added volley of arrows
     */
    addVolleyOfArrows(volleyOfArrows) {
        return this.volleyOfArrowsManager.add(volleyOfArrows);
    }


    /**
     * Get all volley of arrows
     * @returns {Array} Array of volley of arrows instances
     */
    getVolleyOfArrows() {
        return this.volleyOfArrowsManager.getItems();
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
        this.volleyOfArrowsManager.pauseSpineAnimations();
        this.magicShieldManager.pauseSpineAnimations();
    }

    /**
     * Resume all card effect spine animations
     */
    resumeSpineAnimations() {
        this.volleyOfArrowsManager.resumeSpineAnimations();
        this.magicShieldManager.resumeSpineAnimations();
    }

    /**
     * Update all card effects
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        this.volleyOfArrowsManager.update(delta);
        this.magicShieldManager.update(delta);
    }

    /**
     * Clear all card effects
     */
    clear() {
        this.volleyOfArrowsManager.clear();
        this.magicShieldManager.clear();
    }

    /**
     * Destroy the coordinator and clean up
     */
    destroy() {
        this.volleyOfArrowsManager.destroy();
        this.magicShieldManager.destroy();
    }
}
