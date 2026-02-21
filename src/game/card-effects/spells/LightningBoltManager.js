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
            // pointer.worldX/worldY are in design coordinates — snap to grid
            const snapped = this.scene.gridManager.snapToGrid(pointer.worldX, pointer.worldY);

            // Create lightning bolt at tap location (in design coordinates)
            const lightningBolt = new LightningBolt(this.scene, snapped.x, snapped.y, this.scene.enemyManager);
            lightningBolt.create();
            this.scene.cardEffectsCoordinator.addLightningBolt(lightningBolt);

            // Play sound
            soundManager.playSound("sfx/071_ability_active");
        }
    }
}
