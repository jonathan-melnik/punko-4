// -------------------------------------------------
// Card Effects Coordinator - Placeholder for spell effect managers
// -------------------------------------------------

export class CardEffectsCoordinator {
    constructor(scene) {
        this.scene = scene;
    }

    /**
     * Pause all card effect spine animations
     */
    pauseSpineAnimations() {
        // No card effects with spine animations right now.
    }

    /**
     * Resume all card effect spine animations
     */
    resumeSpineAnimations() {
        // No card effects with spine animations right now.
    }

    /**
     * Update all card effects
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        void delta;
    }

    /**
     * Clear all card effects
     */
    clear() {
        // Nothing to clear for now.
    }

    /**
     * Destroy the coordinator and clean up
     */
    destroy() {
        this.clear();
    }
}
