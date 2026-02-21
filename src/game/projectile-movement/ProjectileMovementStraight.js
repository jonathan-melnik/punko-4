// -------------------------------------------------
// ProjectileMovementStraight - Fixed direction, constant speed, one-time rotation
// -------------------------------------------------

import { ProjectileMovement } from "./ProjectileMovement.js";

export class ProjectileMovementStraight extends ProjectileMovement {
    constructor(projectile, config = {}) {
        super(projectile);
        this.speed = config.speed != null ? config.speed : 450;
        /** Radians added to computed rotation (e.g. Math.PI/2 if sprite art points right instead of up). */
        this.spriteAngleOffset = config.spriteAngleOffset != null ? config.spriteAngleOffset : 0;
        this.progress = 0;
        this.totalDistance = 0;
        this.directionX = 0;
        this.directionY = 0;
        this._complete = false;
    }

    update(delta) {
        if (this._complete) return;

        const p = this.projectile;
        if (!p.targetEnemy || !p.targetEnemy.sprite) return;

        const targetX = p.targetEnemy.sprite.x;
        const targetY = p.targetEnemy.sprite.y;

        if (this.totalDistance === 0) {
            const dx = targetX - p.startX;
            const dy = targetY - p.startY;
            this.totalDistance = Math.sqrt(dx * dx + dy * dy);

            if (this.totalDistance > 0) {
                this.directionX = dx / this.totalDistance;
                this.directionY = dy / this.totalDistance;
                const rotation = Math.atan2(dy, dx) + this.spriteAngleOffset;
                p.sprite.setRotation(rotation);
            } else {
                this._complete = true;
                return;
            }
        }

        const deltaSeconds = delta / 1000;
        const moveDistance = this.speed * deltaSeconds;
        const progressIncrement = moveDistance / this.totalDistance;
        this.progress += progressIncrement;
        if (this.progress >= 1) this.progress = 1;

        const newX = p.startX + this.directionX * this.totalDistance * this.progress;
        const newY = p.startY + this.directionY * this.totalDistance * this.progress;
        p.x = newX;
        p.y = newY;
        p.syncSpritePosition();

        if (this.progress >= 1) this._complete = true;
    }

    isComplete() {
        return this._complete;
    }
}
