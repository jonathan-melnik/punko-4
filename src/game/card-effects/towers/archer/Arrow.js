// -------------------------------------------------
// Arrow - Arc-flying arrow (same arc params as MagicProjectile)
// -------------------------------------------------

import { WorldObject } from "../../../WorldObject.js";
import { ProjectileTrail } from "../../../fx/ProjectileTrail.js";
import { ProjectileMovementArc } from "../../../projectile-movement/ProjectileMovementArc.js";

export class Arrow extends WorldObject {
    constructor(scene, startX, startY, targetEnemy, damage) {
        super(scene, startX, startY);
        this.startX = startX;
        this.startY = startY;
        this.targetEnemy = targetEnemy;

        this.isActive = true;
        this.hasHit = false;
        this.damage = damage;
        this.hitRadius = 5;

        this.movement = new ProjectileMovementArc(this, {
            arcHeight: 1,
            arcHeightRandomness: 0.5,
            arcLateral: -20,
            arcLateralRandomness: 5,
            isFixedArcLateral: false,
            durationMin: 200,
            durationMax: 1000,
            fixedXTargetPosition: false,
            arcEasing: "Quad.easeOut",
            spriteAngleOffset: -Math.PI / 2,
        });
    }

    /**
     * Create the arrow sprite (image) via image manager (loads from atlas)
     */
    create() {
        this.sprite = this.scene.imageManager.addImageWithConfig({
            assetKey: "archer-arrow",
            x: this.startX,
            y: this.startY,
            origin: { x: 0.5, y: 0.5 },
            depth: 1,
            scale: 0.5,
        });

        this.trail = new ProjectileTrail({ scene: this.scene, depth: 0.9, color: 0x5ccd47, alpha: 0.5 });

        this.movement.setup();
    }

    /**
     * Update arrow position - follows arc toward target
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        if (!this.isActive || !this.sprite || this.hasHit) return;

        if (this.movement.isComplete()) {
            this.destroy();
            return;
        }

        if (!this.targetEnemy || !this.targetEnemy.isActive || !this.targetEnemy.sprite) {
            this.destroy();
            return;
        }

        this.movement.update(delta);

        if (this.movement.isComplete()) {
            this.hasHit = true;
            this.targetEnemy.onHit(this.damage);
            this.destroy();
            return;
        }

        const endPos = this.movement.endPos;
        const dx = endPos.x - this.x;
        const dy = endPos.y - this.y;
        const distanceToTarget = Math.sqrt(dx * dx + dy * dy);

        if (distanceToTarget <= this.hitRadius) {
            this.hasHit = true;
            this.targetEnemy.onHit(this.damage);
            this.destroy();
            return;
        }

        this.trail.update(delta, this.x, this.y);

        const viewportWidth = this.scene.cameras.main.width;
        const viewportHeight = this.scene.cameras.main.height;
        if (this.x < -50 || this.x > viewportWidth + 50 || this.y < -50 || this.y > viewportHeight + 50) {
            this.destroy();
        }
    }

    destroy() {
        if (this.trail) {
            this.trail.destroy();
            this.trail = null;
        }
        if (this.sprite) {
            this.scene.imageManager.destroyImage(this.sprite);
            this.sprite = null;
        }
        this.isActive = false;
    }

    shouldRemove() {
        return !this.isActive;
    }
}
