// -------------------------------------------------
// MagicShieldManager - Listens for Magic Shield card, creates shield, pushes zombies near base
// -------------------------------------------------

import { eventBus, events } from "../../eventBus.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { gameState } from "../../game-state.js";
import { screenUtils } from "../../../utils/screen-utils.js";
import { MagicShield } from "./MagicShield.js";

const PUSH_RADIUS = 350;
const PUSH_SPEED = 100;

export class MagicShieldManager {
    constructor(scene) {
        this.scene = scene;
        this.shield = null;
        this._onCardUsed = (cardId, pointer) => this.onCardUsed(cardId, pointer);
        eventBus.on(events.cardDragManager.cardUsed, this._onCardUsed);
    }

    onCardUsed(cardId, pointer) {
        if (cardId !== CardId.MagicShield) {
            return;
        }
        if (this.shield != null && this.shield.isActive()) {
            return;
        }
        const health = getCardLevelConfig(CardId.MagicShield, gameState.getCardLevel(CardId.MagicShield))?.health ?? 1000;
        this.shield = new MagicShield(this.scene, health);
    }

    update(delta) {
        if (this.shield != null && !this.shield.isActive()) {
            this.shield = null;
        }
        if (this.shield == null || !this.scene.enemyManager) {
            return;
        }
        const baseX = screenUtils.getDesignCenterX();
        const baseY = 800;
        const deltaSeconds = delta / 1000;
        const pushDistance = PUSH_SPEED * deltaSeconds;

        const enemies = this.scene.enemyManager.getEnemies();
        for (const enemy of enemies) {
            if (!enemy.isActive || !enemy.canWalk) {
                continue;
            }
            const dx = enemy.x - baseX;
            const dy = enemy.y - baseY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist <= 0 || dist > PUSH_RADIUS) {
                continue;
            }
            const nx = dx / dist;
            const ny = dy / dist;
            enemy.x += nx * pushDistance;
            enemy.y += ny * pushDistance;
        }
    }

    getActiveShield() {
        if (this.shield == null || !this.shield.isActive()) {
            return null;
        }
        return this.shield;
    }

    pauseSpineAnimations() {
        if (this.shield != null && this.shield.spine && this.shield.spine.animationState) {
            this.shield.spine.animationState.timeScale = 0;
        }
    }

    resumeSpineAnimations() {
        if (this.shield != null && this.shield.spine && this.shield.spine.animationState) {
            this.shield.spine.animationState.timeScale = 1;
        }
    }

    clear() {
        if (this.shield != null) {
            this.shield.destroy();
            this.shield = null;
        }
    }

    destroy() {
        eventBus.removeListener(events.cardDragManager.cardUsed, this._onCardUsed);
        this.clear();
    }
}
