// -------------------------------------------------
// Projectile - Base class for projectiles (sprite + trail + movement)
// Subclasses set this.movement and implement create() and getHitCheckTargetPosition().
// -------------------------------------------------

import { versionsConfig } from "../../config/game-config.js";

export class Projectile {
    constructor(scene, startX, startY, targetEnemy) {
        this.scene = scene;
        this.x = startX;
        this.y = startY;
        this.sprite = null;
        this.startX = startX;
        this.startY = startY;
        this.targetEnemy = targetEnemy;

        this.isActive = true;
        this.hasHit = false;
        this.damage = versionsConfig.values.punko.damage || 100;
        this.hitRadius = 5;
    }

    /**
     * Create the projectile sprite and trail. Subclasses override and call this.movement.setup().
     */
    create() { }

    /**
     * Position used for distance-based hit check. Subclasses override.
     * @returns {{ x: number, y: number } | null}
     */
    getHitCheckTargetPosition() {
        return null;
    }

    /**
     * Sync sprite position from logical position (this.x, this.y).
     * Call after updating this.x or this.y.
     */
    syncSpritePosition() {
        if (this.sprite) {
            this.sprite.setPosition(this.x, this.y);
        }
    }

    /**
     * Called when movement completes (e.g. reached end of path).
     */
    onAnimationComplete() {
        if (!this.hasHit && this.targetEnemy && this.targetEnemy.isActive) {
            const targetPos = this.getHitCheckTargetPosition();
            const hitX = targetPos?.x ?? this.x;
            const hitY = targetPos?.y ?? this.y;
            this.onTargetHit(hitX, hitY);
            this.hasHit = true;
            this.targetEnemy.onHit(this.damage);
        }
        this.destroy();
    }

    /**
     * Optional hit hook for subclasses.
     * @param {number} hitX
     * @param {number} hitY
     */
    onTargetHit(hitX, hitY) { }

    /**
     * Update projectile: advance movement, hit check, trail.
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        if (!this.isActive || !this.sprite) return;

        if (this.movement.isComplete()) {
            this.destroy();
            return;
        }

        if (!this.hasHit && (!this.targetEnemy || !this.targetEnemy.isActive || !this.targetEnemy.spine)) {
            this.destroy();
            return;
        }

        this.movement.update(delta);

        if (this.movement.isComplete()) {
            this.onAnimationComplete();
            return;
        }

        const pos = this.getHitCheckTargetPosition();
        if (pos && !this.hasHit && this.targetEnemy && this.targetEnemy.isActive) {
            const dx = pos.x - this.x;
            const dy = pos.y - this.y;
            const distanceToTarget = Math.sqrt(dx * dx + dy * dy);

            if (distanceToTarget <= this.hitRadius) {
                this.onTargetHit(this.x, this.y);
                this.hasHit = true;
                this.targetEnemy.onHit(this.damage);
                this.destroy();
                return;
            }
        }

        this.trail.update(delta, this.x, this.y);
    }

    destroy() {
        if (this.trail) {
            this.trail.destroy();
            this.trail = null;
        }
        if (this.sprite) {
            this.sprite.destroy();
            this.sprite = null;
        }
        this.isActive = false;
    }

    shouldRemove() {
        return !this.isActive;
    }
}
