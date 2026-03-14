// -------------------------------------------------
// Card Effects Coordinator - Orchestrates card effect systems.
// -------------------------------------------------

import { eventBus, events } from "../eventBus.js";
import { FireballEffectSystem } from "./FireballEffectSystem.js";
import { LightningBoltEffectSystem } from "./LightningBoltEffectSystem.js";
import { SnowballEffectSystem } from "./SnowballEffectSystem.js";
import { VolleyOfArrowsEffectSystem } from "./VolleyOfArrowsEffectSystem.js";

export class CardEffectsCoordinator {
    constructor(scene) {
        this.scene = scene;

        this.fireballSystem = new FireballEffectSystem(scene);
        this.lightningBoltSystem = new LightningBoltEffectSystem(scene);
        this.volleyOfArrowsSystem = new VolleyOfArrowsEffectSystem(scene);
        this.snowballSystem = new SnowballEffectSystem(scene);
        this.systems = [this.fireballSystem, this.lightningBoltSystem, this.volleyOfArrowsSystem, this.snowballSystem];

        this.onCardSelected = (cardId, metadata = {}) => {
            this.systems.forEach(system => system.handleCardSelected(cardId, metadata));
        };

        eventBus.on(events.boostersMenu.cardSelected, this.onCardSelected);
    }

    /**
     * Pause all card effect spine animations
     */
    pauseSpineAnimations() {
        this.systems.forEach(system => system.pauseSpineAnimations());
    }

    /**
     * Resume all card effect spine animations
     */
    resumeSpineAnimations() {
        this.systems.forEach(system => system.resumeSpineAnimations());
    }

    /**
     * Update all card effects
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        this.systems.forEach(system => system.update(delta));
    }

    hasActiveFireballsOnScreen() {
        return this.fireballSystem.hasActiveProjectilesOnScreen();
    }

    /**
     * Clear all card effects
     */
    clear() {
        this.systems.forEach(system => system.clear());
    }

    /**
     * Destroy the coordinator and clean up
     */
    destroy() {
        eventBus.removeListener(events.boostersMenu.cardSelected, this.onCardSelected);
        this.systems.forEach(system => system.destroy());
    }
}
