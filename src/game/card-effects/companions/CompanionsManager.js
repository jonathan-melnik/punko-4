// -------------------------------------------------
// Companions Manager - Spawns Razor and Sniper on the base next to Punko
// -------------------------------------------------

import { eventBus, events } from "../../eventBus.js";
import { CardId } from "../../../config/card-data.js";
import { Razor } from "./Razor.js";
import { Sniper } from "./Sniper.js";

/** Design-space slot positions on the base next to Punko (Punko at 180, 537) */
const SLOT_POSITIONS = [
    { x: 120, y: 557 },  // left of Punko
    { x: 240, y: 557 },  // right of Punko
    { x: 150, y: 557 },  // left-mid
];

export class CompanionsManager {
    constructor(scene) {
        this.scene = scene;
        this.razors = [];
        this.snipers = [];
        this.nextSlotIndex = 0;
        this._onCardUsed = (cardId, pointer) => this.onCardUsed(cardId, pointer);
        eventBus.on(events.cardDragManager.cardUsed, this._onCardUsed);
    }

    onCardUsed(cardId, pointer) {
        if (cardId !== CardId.Razor && cardId !== CardId.Sniper) {
            return;
        }
        // One companion per type: if we already have one, this is a level-up only — do not spawn another
        if (cardId === CardId.Razor) {
            if (this.razors.length > 0) return;
        } else {
            if (this.snipers.length > 0) return;
        }
        if (this.nextSlotIndex >= SLOT_POSITIONS.length) {
            this.scene.errorMessageManager?.showCantBuildHere?.();
            return;
        }
        const slot = SLOT_POSITIONS[this.nextSlotIndex];
        this.nextSlotIndex++;
        if (cardId === CardId.Razor) {
            const razor = new Razor(this.scene, slot.x, slot.y);
            this.razors.push(razor);
        } else {
            const sniper = new Sniper(this.scene, slot.x, slot.y);
            this.snipers.push(sniper);
        }
    }

    update(delta) {
        this.razors.forEach(r => r.update(delta));
        this.snipers.forEach(s => s.update(delta));
    }

    pauseSpineAnimations() {
        [...this.razors, ...this.snipers].forEach(companion => {
            if (companion.spine?.animationState) {
                companion.spine.animationState.timeScale = 0;
            }
        });
    }

    resumeSpineAnimations() {
        [...this.razors, ...this.snipers].forEach(companion => {
            if (companion.spine?.animationState) {
                companion.spine.animationState.timeScale = 1;
            }
        });
    }

    destroy() {
        eventBus.removeListener(events.cardDragManager.cardUsed, this._onCardUsed);
        this.razors.forEach(r => r.destroy());
        this.razors = [];
        this.snipers.forEach(s => s.destroy());
        this.snipers = [];
    }
}
