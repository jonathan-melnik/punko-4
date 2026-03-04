// -------------------------------------------------
// MagicShieldManager - Listens for Magic Shield card, creates shield, pushes zombies near base
// -------------------------------------------------

import { eventBus, events } from "../../eventBus.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { gameState } from "../../game-state.js";
import { gameConfig } from "../../../config/game-config.js";
import { screenUtils } from "../../../utils/screen-utils.js";
import { MagicShield } from "./MagicShield.js";

const SHIELD_PUSH_CENTER_Y = 850;
const SHIELD_PUSH_RADIUS = 600;
const SHIELD_ENEMY_APPROACH_INSET = 5;
const SHIELD_ATTACK_RING_WIDTH = 15;
const PUSH_OUTSIDE_PADDING = 8;
const PUSH_SPEED = 300;
const SHIELD_WALK_RESUME_DELAY_MAX_MS = 2000;
const getShieldPushCenterY = () => SHIELD_PUSH_CENTER_Y + gameConfig.baseAreaOffsetY;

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
        const shieldCenterX = screenUtils.getDesignCenterX();
        const shieldCenterY = getShieldPushCenterY();
        const enemyContactRadius = SHIELD_PUSH_RADIUS - SHIELD_ENEMY_APPROACH_INSET;
        const y = shieldCenterY - SHIELD_PUSH_RADIUS + 60; // a little offset for the asset
        this.shield = new MagicShield(this.scene, y, health, shieldCenterX, shieldCenterY, enemyContactRadius);
    }

    update(delta) {
        if (this.shield != null && !this.shield.isActive()) {
            this.releaseShieldAttackers();
            this.shield = null;
        }
        if (this.shield == null || !this.scene.enemyManager) {
            return;
        }
        const shieldCenterX = screenUtils.getDesignCenterX();
        const shieldCenterY = getShieldPushCenterY();
        const enemyContactRadius = SHIELD_PUSH_RADIUS - SHIELD_ENEMY_APPROACH_INSET;
        const deltaSeconds = delta / 1000;
        const pushDistance = PUSH_SPEED * deltaSeconds;

        const enemies = this.scene.enemyManager.getEnemies();
        for (const enemy of enemies) {
            if (!enemy.isActive) {
                continue;
            }
            const isDying = enemy.isDying?.();
            const dx = enemy.x - shieldCenterX;
            const dy = enemy.y - shieldCenterY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const isInAttackRing = dist >= enemyContactRadius && dist <= enemyContactRadius + SHIELD_ATTACK_RING_WIDTH;

            if (!isDying && isInAttackRing) {
                enemy.isAttackingShield = true;
                enemy.canWalk = false;
                if (!enemy.isAttacking) {
                    enemy.isAttacking = true;
                    enemy.playAnimation?.("attack", true);
                }
                continue;
            }

            // Enemy left the shield ring, restore normal walking state.
            if (!isDying && enemy.isAttackingShield) {
                enemy.isAttackingShield = false;
                enemy.isAttacking = false;
                enemy.canWalk = true;
                enemy.playAnimation?.("walk", true);
            }

            // Only push enemies that are currently inside the shield circle.
            if (dist >= enemyContactRadius) {
                continue;
            }

            // Radial push away from the shield center; if exactly at center, push upward.
            const nx = dist > 0 ? dx / dist : 0;
            const ny = dist > 0 ? dy / dist : -1;

            // Move outward while clamping to just outside the circle edge.
            const nextDist = Math.min(enemyContactRadius + PUSH_OUTSIDE_PADDING, dist + pushDistance);
            enemy.x = shieldCenterX + nx * nextDist;
            enemy.y = shieldCenterY + ny * nextDist;

            if (enemy.spine) {
                enemy.spine.setPosition(enemy.x, enemy.y);
            }
        }
    }

    releaseShieldAttackers() {
        if (!this.scene.enemyManager) {
            return;
        }
        const enemies = this.scene.enemyManager.getEnemies();
        for (const enemy of enemies) {
            if (!enemy.isActive || enemy.isDying?.() || !enemy.isAttackingShield) {
                continue;
            }
            enemy.isAttackingShield = false;
            enemy.isAttacking = false;
            enemy.canWalk = false;

            if (enemy.shieldWalkResumeTimer) {
                this.scene.time.removeEvent(enemy.shieldWalkResumeTimer);
                enemy.shieldWalkResumeTimer = null;
            }

            const delayMs = Math.random() * SHIELD_WALK_RESUME_DELAY_MAX_MS;
            enemy.shieldWalkResumeTimer = this.scene.time.delayedCall(delayMs, () => {
                enemy.shieldWalkResumeTimer = null;
                if (!enemy.isActive || enemy.isDying?.() || enemy.isAttackingShield) {
                    return;
                }
                enemy.canWalk = true;
                enemy.playAnimation?.("walk", true);
            });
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
        this.releaseShieldAttackers();
    }

    destroy() {
        eventBus.removeListener(events.cardDragManager.cardUsed, this._onCardUsed);
        this.clear();
    }
}
