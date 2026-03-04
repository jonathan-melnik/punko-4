// -------------------------------------------------
// Companions Manager - Spawns Razor, Jack and Alien on the base next to Punko
// -------------------------------------------------

import { eventBus, events } from "../../eventBus.js";
import { CardId } from "../../../config/card-data.js";
import { Razor } from "./Razor.js";
import { Jack } from "./Jack.js";
import { Alien } from "./Alien.js";
import { gameConfig } from "../../../config/game-config.js";
import { screenUtils } from "../../../utils/screen-utils.js";

// Design-space slot positions on the base next to Punko (Punko at 180, 537)
const centerX = screenUtils.getDesignCenterX();
const SLOT_POSITIONS = [
    { x: centerX - 100, y: 557 + gameConfig.baseAreaOffsetY },  // left of Punko
    { x: centerX + 100, y: 557 + gameConfig.baseAreaOffsetY },  // right of Punko
].sort(() => Math.random() - 0.5); // random sort

export class CompanionsManager {
    constructor(scene) {
        this.scene = scene;
        this.razors = [];
        this.jacks = [];
        this.aliens = [];
        this.nextSlotIndex = 0;
        this._onCardUsed = (cardId, pointer) => this.onCardUsed(cardId, pointer);
        eventBus.on(events.cardDragManager.cardUsed, this._onCardUsed);
    }

    onCardUsed(cardId, pointer) {
        if (cardId !== CardId.Razor && cardId !== CardId.Jack && cardId !== CardId.Alien) {
            return;
        }
        // One companion per type: if we already have one, this is a level-up only — do not spawn another
        if (cardId === CardId.Razor) {
            if (this.razors.length > 0) return;
        } else if (cardId === CardId.Jack) {
            if (this.jacks.length > 0) return;
        } else {
            if (this.aliens.length > 0) return;
        }
        if (this.nextSlotIndex >= SLOT_POSITIONS.length) {
            this.scene.errorMessageManager?.showCantBuildHere?.();
            return;
        }
        const slot = SLOT_POSITIONS[this.nextSlotIndex];
        this.nextSlotIndex++;
        const initialFacingRight = slot.x < centerX;
        if (cardId === CardId.Razor) {
            const razor = new Razor(this.scene, slot.x, slot.y, { initialFacingRight });
            this.razors.push(razor);
        } else if (cardId === CardId.Jack) {
            const jack = new Jack(this.scene, slot.x, slot.y, { initialFacingRight });
            this.jacks.push(jack);
        } else {
            const alien = new Alien(this.scene, slot.x, slot.y, { initialFacingRight });
            this.aliens.push(alien);
        }
    }

    update(delta) {
        this.razors.forEach(r => r.update(delta));
        this.jacks.forEach(j => j.update(delta));
        this.aliens.forEach(a => a.update(delta));
    }

    pauseSpineAnimations() {
        [...this.razors, ...this.jacks, ...this.aliens].forEach(companion => {
            if (companion.spine?.animationState) {
                companion.spine.animationState.timeScale = 0;
            }
        });
    }

    resumeSpineAnimations() {
        [...this.razors, ...this.jacks, ...this.aliens].forEach(companion => {
            if (companion.spine?.animationState) {
                companion.spine.animationState.timeScale = 1;
            }
        });
    }

    destroy() {
        eventBus.removeListener(events.cardDragManager.cardUsed, this._onCardUsed);
        this.razors.forEach(r => r.destroy());
        this.razors = [];
        this.jacks.forEach(j => j.destroy());
        this.jacks = [];
        this.aliens.forEach(a => a.destroy());
        this.aliens = [];
    }
}
