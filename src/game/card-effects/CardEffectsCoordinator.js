// -------------------------------------------------
// Card Effects Coordinator - Coordinates fireballs, lightning bolts, and volley of arrows managers
// -------------------------------------------------

import { FireballManager } from "./spells/FireballManager.js";
import { LightningBoltManager } from "./spells/LightningBoltManager.js";
import { VolleyOfArrowsManager } from "./spells/VolleyOfArrowsManager.js";

export class CardEffectsCoordinator {
    constructor(scene) {
        this.scene = scene;
        this.fireballsManager = new FireballManager(scene);
        this.LightningBoltManager = new LightningBoltManager(scene);
        this.volleyOfArrowsManager = new VolleyOfArrowsManager(scene);
    }

    /**
     * Add a fireball to the manager
     * @param {Fireball} fireball - The fireball instance to add
     * @returns {Fireball} The added fireball
     */
    addFireball(fireball) {
        return this.fireballsManager.add(fireball);
    }

    /**
     * Add a lightning bolt to the manager
     * @param {LightningBolt} lightningBolt - The lightning bolt instance to add
     * @returns {LightningBolt} The added lightning bolt
     */
    addLightningBolt(lightningBolt) {
        return this.LightningBoltManager.add(lightningBolt);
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
     * Get all fireballs
     * @returns {Array} Array of fireball instances
     */
    getFireballs() {
        return this.fireballsManager.getItems();
    }

    /**
     * Get all lightning bolts
     * @returns {Array} Array of lightning bolt instances
     */
    getLightningBolts() {
        return this.LightningBoltManager.getItems();
    }

    /**
     * Get all volley of arrows
     * @returns {Array} Array of volley of arrows instances
     */
    getVolleyOfArrows() {
        return this.volleyOfArrowsManager.getItems();
    }

    /**
     * Pause all card effect spine animations
     */
    pauseSpineAnimations() {
        this.fireballsManager.pauseSpineAnimations();
        this.LightningBoltManager.pauseSpineAnimations();
        this.volleyOfArrowsManager.pauseSpineAnimations();
    }

    /**
     * Resume all card effect spine animations
     */
    resumeSpineAnimations() {
        this.fireballsManager.resumeSpineAnimations();
        this.LightningBoltManager.resumeSpineAnimations();
        this.volleyOfArrowsManager.resumeSpineAnimations();
    }

    /**
     * Check if there are any active fireballs on screen
     * @returns {boolean} True if there are active fireballs on screen
     */
    hasActiveFireballsOnScreen() {
        return this.fireballsManager.hasActiveOnScreen();
    }

    /**
     * Update all card effects
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        this.fireballsManager.update(delta);
        this.LightningBoltManager.update(delta);
        this.volleyOfArrowsManager.update(delta);
    }

    /**
     * Clear all card effects
     */
    clear() {
        this.fireballsManager.clear();
        this.LightningBoltManager.clear();
        this.volleyOfArrowsManager.clear();
    }

    /**
     * Destroy the coordinator and clean up
     */
    destroy() {
        this.fireballsManager.destroy();
        this.LightningBoltManager.destroy();
        this.volleyOfArrowsManager.destroy();
    }
}
