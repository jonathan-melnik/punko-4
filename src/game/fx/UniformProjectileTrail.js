// -------------------------------------------------
// UniformProjectileTrail - Constant-width rounded trail for projectiles
// -------------------------------------------------

import { WORLD_DEPTH } from "../../config/depth-config.js";

export class UniformProjectileTrail {
    constructor(config = {}) {
        this.scene = config.scene;
        this.depth = config.depth != null ? config.depth : WORLD_DEPTH.PROJECTILE_TRAIL_MAGIC;
        this.color = config.color != null ? config.color : 0xe15fb2;
        this.alpha = config.alpha != null ? config.alpha : 1.0;
        this.updateInterval = config.updateInterval != null ? config.updateInterval : 10;
        this.pointLifetime = config.pointLifetime != null ? config.pointLifetime : 7;
        this.decayRate = config.decayRate != null ? config.decayRate : 0.5 * 60;
        this.width = config.width != null ? config.width : 4;
        this.roundCaps = config.roundCaps !== false;
        this.maxLengthPx = Number.isFinite(config.maxLengthPx) ? Math.max(0, config.maxLengthPx) : null;

        this.trailTimer = 0;
        this.trailPoints = [];
        this.trail = this.scene.shapeManager.addShape({ depth: this.depth });
    }

    /**
     * Update trail: advance timer, optionally add point, redraw, decay points.
     * @param {number} delta - Time delta in milliseconds
     * @param {number} x - Current x position
     * @param {number} y - Current y position
     */
    update(delta, x, y) {
        if (!this.trail) {
            return;
        }

        this.trailTimer += delta;
        if (this.trailTimer >= this.updateInterval) {
            this.trailPoints.push({ x, y, time: this.pointLifetime });
            this.trailTimer = 0;
        }
        this.trimToMaxLength();

        this.trail.clear();

        if (this.trailPoints.length > 1) {
            const color = typeof this.color === "function" ? this.color() : this.color;

            this.trail.lineStyle(this.width, color, this.alpha);
            this.trail.beginPath();
            this.trail.moveTo(this.trailPoints[0].x, this.trailPoints[0].y);
            for (let index = 1; index < this.trailPoints.length; ++index) {
                const point = this.trailPoints[index];
                this.trail.lineTo(point.x, point.y);
            }
            this.trail.strokePath();
            this.trail.closePath();

            if (this.roundCaps) {
                const capRadius = this.width * 0.5;
                const tail = this.trailPoints[0];
                const head = this.trailPoints[this.trailPoints.length - 1];
                this.trail.fillStyle(color, this.alpha);
                this.trail.fillCircle(tail.x, tail.y, capRadius);
                this.trail.fillCircle(head.x, head.y, capRadius);
            }
        }

        // Decay point lifetimes and remove expired
        const deltaSeconds = delta / 1000;
        for (let index = 0; index < this.trailPoints.length; ++index) {
            const point = this.trailPoints[index];
            point.time -= deltaSeconds * this.decayRate;

            if (point.time <= 0) {
                this.trailPoints.splice(index, 1);
                index -= 1;
            }
        }
    }

    /**
     * Keep total polyline length within maxLengthPx by removing oldest points.
     */
    trimToMaxLength() {
        if (!Number.isFinite(this.maxLengthPx) || this.maxLengthPx <= 0 || this.trailPoints.length <= 2) {
            return;
        }

        let totalLength = 0;
        for (let index = 1; index < this.trailPoints.length; ++index) {
            const prev = this.trailPoints[index - 1];
            const next = this.trailPoints[index];
            totalLength += Math.hypot(next.x - prev.x, next.y - prev.y);
        }

        while (totalLength > this.maxLengthPx && this.trailPoints.length > 2) {
            const tail = this.trailPoints[0];
            const next = this.trailPoints[1];
            totalLength -= Math.hypot(next.x - tail.x, next.y - tail.y);
            this.trailPoints.shift();
        }
    }

    /**
     * Destroy the trail graphics and clear points.
     */
    destroy() {
        if (this.trail) {
            this.trail.destroy();
            this.trail = null;
        }
        this.trailPoints = [];
    }
}
