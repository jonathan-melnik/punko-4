// -------------------------------------------------
// ProjectileMovementHomingMissile - Steering homing movement with capped turn rate
// -------------------------------------------------

import { ProjectileMovement } from "./ProjectileMovement.js";

export class ProjectileMovementHomingMissile extends ProjectileMovement {
    constructor(projectile, config = {}) {
        super(projectile);
        this.speed = config.speed != null ? config.speed : 520;
        this.turnRate = config.turnRate != null ? config.turnRate : 6;
        this.homingDelayMs = config.homingDelayMs != null ? config.homingDelayMs : 1000;
        this.maxLifetimeMs = config.maxLifetimeMs != null ? config.maxLifetimeMs : 1800;
        this.initialHeadingOffsetRad = config.initialHeadingOffsetRad != null ? config.initialHeadingOffsetRad : 0;
        this.spriteAngleOffset = config.spriteAngleOffset != null ? config.spriteAngleOffset : -Math.PI / 2;
        this.speedRampStartPct = config.speedRampStartPct != null ? config.speedRampStartPct : 1;
        this.speedRampDurationMs = config.speedRampDurationMs != null ? config.speedRampDurationMs : 0;

        this.directionX = 1;
        this.directionY = 0;
        this.elapsedMs = 0;
        this._complete = false;
    }

    setup() {
        const p = this.projectile;
        if (!p.targetEnemy?.spine) {
            this._complete = true;
            return;
        }

        const dx = p.targetEnemy.spine.x - p.startX;
        const dy = p.targetEnemy.spine.y - p.startY;
        const targetAngle = Math.atan2(dy, dx);
        const startAngle = targetAngle + this.initialHeadingOffsetRad;
        this.directionX = Math.cos(startAngle);
        this.directionY = Math.sin(startAngle);

        if (p.sprite) {
            p.sprite.setRotation(startAngle + this.spriteAngleOffset);
        }
    }

    update(delta) {
        if (this._complete) return;

        const p = this.projectile;
        if (!p.targetEnemy?.spine || !p.targetEnemy.isActive) {
            this._complete = true;
            return;
        }

        const deltaSeconds = delta / 1000;
        const targetDx = p.targetEnemy.spine.x - p.x;
        const targetDy = p.targetEnemy.spine.y - p.y;
        const targetDistance = Math.hypot(targetDx, targetDy);

        const canHome = this.elapsedMs >= this.homingDelayMs;
        if (canHome && targetDistance > 0) {
            const desiredAngle = Math.atan2(targetDy, targetDx);
            const currentAngle = Math.atan2(this.directionY, this.directionX);
            const angleDelta = this.normalizeAngle(desiredAngle - currentAngle);
            const maxTurnThisFrame = this.turnRate * deltaSeconds;
            const turnAmount = this.clamp(angleDelta, -maxTurnThisFrame, maxTurnThisFrame);
            const newAngle = currentAngle + turnAmount;
            this.directionX = Math.cos(newAngle);
            this.directionY = Math.sin(newAngle);
        }

        let effectiveSpeed = this.speed;
        if (this.speedRampDurationMs > 0) {
            const t = Math.min(1, this.elapsedMs / this.speedRampDurationMs);
            effectiveSpeed = this.speed * (this.speedRampStartPct + (1 - this.speedRampStartPct) * t);
        }
        const moveDistance = effectiveSpeed * deltaSeconds;
        p.x += this.directionX * moveDistance;
        p.y += this.directionY * moveDistance;
        p.syncSpritePosition();

        if (p.sprite) {
            const rotation = Math.atan2(this.directionY, this.directionX) + this.spriteAngleOffset;
            p.sprite.setRotation(rotation);
        }

        this.elapsedMs += delta;
        if (this.elapsedMs >= this.maxLifetimeMs) {
            this._complete = true;
        }
    }

    normalizeAngle(angle) {
        while (angle > Math.PI) angle -= Math.PI * 2;
        while (angle < -Math.PI) angle += Math.PI * 2;
        return angle;
    }

    clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    isComplete() {
        return this._complete;
    }
}
