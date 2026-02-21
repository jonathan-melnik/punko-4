// -------------------------------------------------
// Card Effect Manager Base - Base class for card effect managers
// -------------------------------------------------

export class CardEffectManagerBase {
    constructor(scene) {
        this.scene = scene;
        this.items = [];
    }

    /**
     * Add an effect instance to the manager
     * @param {Object} item - The effect instance to add (Fireball, LightningBolt, VolleyOfArrows, etc.)
     * @returns {Object} The added item
     */
    add(item) {
        this.items.push(item);
        return item;
    }

    /**
     * Get all effect instances
     * @returns {Array} Array of effect instances
     */
    getItems() {
        return this.items;
    }

    /**
     * Pause all spine animations for managed effects
     */
    pauseSpineAnimations() {
        this.items.forEach(item => {
            if (item.sprite && item.sprite.animationState) {
                item.sprite.animationState.timeScale = 0;
            }
        });
    }

    /**
     * Resume all spine animations for managed effects
     */
    resumeSpineAnimations() {
        this.items.forEach(item => {
            if (item.sprite && item.sprite.animationState) {
                item.sprite.animationState.timeScale = 1;
            }
        });
    }

    /**
     * Update all effects and remove destroyed ones
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        this.items.forEach(item => {
            if (item.isActive) {
                item.update(delta);
            }
        });
        this.items = this.items.filter(item => {
            if (item.shouldRemove && item.shouldRemove()) {
                return false;
            }
            return true;
        });
    }

    /**
     * Clear all effects
     */
    clear() {
        this.items = [];
    }

    /**
     * Destroy the manager and clean up
     */
    destroy() {
        this.clear();
    }
}
