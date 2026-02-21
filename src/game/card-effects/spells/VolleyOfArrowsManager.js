// -------------------------------------------------
// Volley Of Arrows Manager - Manages volley of arrows card effects
// -------------------------------------------------

import { CardEffectManagerBase } from "../CardEffectManagerBase.js";
import { eventBus, events } from "../../eventBus.js";
import { CardId } from "../../../config/card-data.js";
import { VolleyOfArrows } from "./VolleyOfArrows.js";

export class VolleyOfArrowsManager extends CardEffectManagerBase {
    // Inherits all behavior from CardEffectManagerBase
    constructor(scene) {
        super(scene);
        eventBus.on(events.cardDragManager.cardUsed, (cardId, pointer) => this.onCardUsed(cardId, pointer));
    }

    onCardUsed(cardId, pointer) {
        // Place the ability based on card type
        if (cardId === CardId.VolleyOfArrows) {
            // Target position in design coordinates
            const x = pointer.worldX ?? pointer.x;
            const y = pointer.worldY ?? pointer.y;

            // Create volley of arrows at tap location (in design coordinates)
            const volleyOfArrows = new VolleyOfArrows(this.scene, x, y, "normal");
            volleyOfArrows.create();
            this.scene.cardEffectsCoordinator.addVolleyOfArrows(volleyOfArrows);

            // Play sound
            // soundManager.playSound("sfx/071_ability_active");
        }
    }
}
