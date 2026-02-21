// -------------------------------------------------
// Fireball Manager - Manages fireball card effects
// -------------------------------------------------

import { CardEffectManagerBase } from "../CardEffectManagerBase.js";
import { eventBus, events } from "../../eventBus.js";
import { CardId } from "../../../config/card-data.js";
import { soundManager } from "../../../managers/sound-manager.js";
import { Fireball } from "./Fireball.js";

export class FireballManager extends CardEffectManagerBase {
    constructor(scene) {
        super(scene);
        eventBus.on(events.cardDragManager.cardUsed, (cardId, pointer) => this.onCardUsed(cardId, pointer));
    }
    onCardUsed(cardId, pointer) {
        if (cardId === CardId.Fireball) {
            // Get Punko's position (in design coordinates)
            const punkoPos = this.scene.punko ? this.scene.punko.getPosition() : { x: 0, y: 0 };

            // Snap target X to grid cell center (pointer.worldX/worldY are in design coordinates)
            let snappedTargetX = pointer.x;
            if (this.scene.gridManager) {
                const snapped = this.scene.gridManager.snapToGrid(pointer.worldX, pointer.worldY);
                snappedTargetX = snapped.x;
            }

            // Create fireball from center X and Punko's Y toward tap location (in design coordinates)
            const startX = snappedTargetX;
            const targetY = punkoPos.y - 1; // to set up direction
            const fireball = new Fireball(this.scene, startX, punkoPos.y, snappedTargetX, targetY, this.scene.enemyManager);
            this.scene.cardEffectsCoordinator.addFireball(fireball);

            // Play sound
            soundManager.playSound("sfx/071_ability_active");
        }
    }

    /**
     * Check if there are any active fireballs on screen
     * @returns {boolean} True if there are active fireballs on screen
     */
    hasActiveOnScreen() {
        if (!this.items || this.items.length === 0) {
            return false;
        }
        return this.items.some(fireball => fireball.isActive && fireball.isOnScreen());
    }
}
