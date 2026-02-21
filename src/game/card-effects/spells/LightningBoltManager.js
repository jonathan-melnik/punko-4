// -------------------------------------------------
// Lightning Bolts Manager - Manages lightning bolt card effects
// -------------------------------------------------

import { CardEffectManagerBase } from "../CardEffectManagerBase.js";
import { eventBus, events } from "../../eventBus.js";
import { CardId } from "../../../config/card-data.js";
import { soundManager } from "../../../managers/sound-manager.js";
import { LightningBolt } from "./LightningBolt.js";

export class LightningBoltManager extends CardEffectManagerBase {
    // Inherits all behavior from CardEffectManagerBase
    constructor(scene) {
        super(scene);
        eventBus.on(events.cardDragManager.cardUsed, (cardId, pointer) => this.onCardUsed(cardId, pointer));
    }
    onCardUsed(cardId, pointer) {
        if (cardId === CardId.LightningBolt) {
            // pointer.worldX/worldY are in design coordinates
            const x = pointer.worldX ?? pointer.x;
            const y = pointer.worldY ?? pointer.y;

            // Create lightning bolt at tap location (in design coordinates)
            const lightningBolt = new LightningBolt(this.scene, x, y, this.scene.enemyManager);
            lightningBolt.create();
            this.scene.cardEffectsCoordinator.addLightningBolt(lightningBolt);

            // Play sound
            soundManager.playSound("sfx/071_ability_active");
        }
    }
}
