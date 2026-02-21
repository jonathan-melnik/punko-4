// -------------------------------------------------
// ProjectileMovementArc - Quadratic Bezier arc with homing and tangent-based rotation
// -------------------------------------------------

import { ProjectileMovement } from "./ProjectileMovement.js";
import { screenUtils } from "../../utils/screen-utils.js";

export class ProjectileMovementArc extends ProjectileMovement {
    constructor(projectile, config = {}) {
        super(projectile);

        this.arcHeight = config.arcHeight != null ? config.arcHeight : 1;
        this.arcHeightRandomness = config.arcHeightRandomness != null ? config.arcHeightRandomness : 0.5;
        this.arcLateral = config.arcLateral != null ? config.arcLateral : 0;
        this.arcLateralRandomness = config.arcLateralRandomness != null ? config.arcLateralRandomness : 30;
        this.isFixedArcLateral = config.isFixedArcLateral != null ? config.isFixedArcLateral : true;
        this.durationMin = config.durationMin != null ? config.durationMin : 200;
        this.durationMax = config.durationMax != null ? config.durationMax : 1000;
        this.distanceMax = config.distanceMax != null ? config.distanceMax : 1000;
        this.fixedXTargetPosition = config.fixedXTargetPosition != null ? config.fixedXTargetPosition : false;
        this.arcEasing = config.arcEasing != null ? config.arcEasing : "Quad.easeOut";
        /** Radians added to computed rotation (e.g. Math.PI/2 if sprite art points right instead of up). */
        this.spriteAngleOffset = config.spriteAngleOffset != null ? config.spriteAngleOffset : 0;

        this.duration = 0;
        this.animationTime = 0;
        this._isAnimating = false;
        this._complete = false;
        this.startPos = { x: 0, y: 0 };
        this.midPos = { x: 0, y: 0 };
        this.endPos = { x: 0, y: 0 };
    }

    setup() {
        const p = this.projectile;
        this.startPos = { x: p.startX, y: p.startY };

        if (!p.targetEnemy || !p.targetEnemy.sprite) {
            this._complete = true;
            return;
        }

        const targetX = p.targetEnemy.sprite.x;
        const targetY = p.targetEnemy.sprite.y;
        this.endPos = { x: targetX, y: targetY };

        const targetDirection = Math.sign(this.endPos.x - this.startPos.x);
        if (this.fixedXTargetPosition) {
            this.endPos.x = this.startPos.x;
        }

        const direction = {
            x: this.endPos.x - this.startPos.x,
            y: this.endPos.y - this.startPos.y,
        };
        const distance = Math.sqrt(direction.x * direction.x + direction.y * direction.y);
        const distanceMax = screenUtils.getDesignHeight() * 0.5;
        const normalizedDistance = Math.min(1, Math.max(0, distance / distanceMax));
        this.duration = (this.durationMax - this.durationMin) * normalizedDistance + this.durationMin;

        this.midPos = {
            x: this.startPos.x + direction.x * 0.5,
            y: this.startPos.y + direction.y * 0.5,
        };

        let lateralOffset = this.arcLateral;
        if (lateralOffset !== 0 && !this.isFixedArcLateral) {
            lateralOffset *= targetDirection;
        }
        const randomMarginX = (Math.random() - 0.5) * 2 * this.arcLateralRandomness;
        this.midPos.x += lateralOffset + randomMarginX;
        const randomMarginY = (Math.random() - 0.5) * 2 * this.arcHeightRandomness;
        this.midPos.y += this.arcHeight + randomMarginY;

        this.animationTime = 0;
        this._isAnimating = true;
    }

    calculateArcPosition(start, mid, end, t) {
        t = Math.max(0, Math.min(1, t));
        const u = 1 - t;
        const tt = t * t;
        const uu = u * u;
        return {
            x: uu * start.x + 2 * u * t * mid.x + tt * end.x,
            y: uu * start.y + 2 * u * t * mid.y + tt * end.y,
        };
    }

    evaluateEasing(t, easing) {
        t = Math.max(0, Math.min(1, t));
        if (easing === "Quad.easeOut") return t * (2 - t);
        if (easing === "Quad.easeIn") return t * t;
        if (easing === "Quad.easeInOut") return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
        if (easing === "Linear") return t;
        return t * (2 - t);
    }

    calculateArcTangent(start, mid, end, t) {
        t = Math.max(0, Math.min(1, t));
        const u = 1 - t;
        const dx = 2 * u * (mid.x - start.x) + 2 * t * (end.x - mid.x);
        const dy = 2 * u * (mid.y - start.y) + 2 * t * (end.y - mid.y);
        return { dx, dy };
    }

    update(delta) {
        if (!this._isAnimating || this._complete) return;

        const p = this.projectile;
        this.animationTime += delta;
        const t = this.animationTime / this.duration;
        const curveValue = this.evaluateEasing(t, this.arcEasing);
        const prevPos = { x: p.x, y: p.y };

        if (p.targetEnemy && p.targetEnemy.sprite && p.targetEnemy.isActive) {
            this.endPos.x = p.targetEnemy.sprite.x;
            this.endPos.y = p.targetEnemy.sprite.y;
            if (this.fixedXTargetPosition) this.endPos.x = this.startPos.x;
        }

        const newPos = this.calculateArcPosition(this.startPos, this.midPos, this.endPos, curveValue);
        p.x = newPos.x;
        p.y = newPos.y;
        p.syncSpritePosition();

        const direction = { x: newPos.x - prevPos.x, y: newPos.y - prevPos.y };
        if (direction.x !== 0 || direction.y !== 0) {
            const rotation = Math.atan2(direction.y, direction.x) - (3 * Math.PI) / 2 + this.spriteAngleOffset;
            p.sprite.setRotation(rotation);
        }

        if (t >= 1.0) {
            this._isAnimating = false;
            this._complete = true;
        }
    }

    isComplete() {
        return this._complete;
    }
}
