// -------------------------------------------------
// ProjectileTrail - Reusable graphics trail for projectiles/arrows
// -------------------------------------------------

import { WORLD_DEPTH } from "../../config/depth-config.js";

export class ProjectileTrail {
    constructor(config = {}) {
        this.scene = config.scene;
        this.depth = config.depth != null ? config.depth : WORLD_DEPTH.PROJECTILE_TRAIL_MAGIC;
        this.color = config.color != null ? config.color : 0xe15fb2;
        this.alpha = config.alpha != null ? config.alpha : 1.0;
        this.updateInterval = config.updateInterval != null ? config.updateInterval : 10;
        this.pointLifetime = config.pointLifetime != null ? config.pointLifetime : 7;
        this.decayRate = config.decayRate != null ? config.decayRate : 0.5 * 60;
        this.tailWidth = config.tailWidth != null ? config.tailWidth : 0;
        this.bodyWidth = config.bodyWidth != null ? config.bodyWidth : 4;
        this.headWidth = config.headWidth != null ? config.headWidth : 5;

        this.trailTimer = 0;
        this.trailPoints = [];
        this.trail = this.scene.shapeManager.addShape({ depth: this.depth });
    }

    /**
     * Linear interpolation helper for trail line widths
     */
    linearInterpolation(norm, min, max) {
        return (max - min) * norm + min;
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

        this.trail.clear();

        if (this.trailPoints.length > 4) {
            const color = typeof this.color === "function" ? this.color() : this.color;

            this.trail.beginPath();
            this.trail.moveTo(this.trailPoints[0].x, this.trailPoints[0].y);

            // Body: thin at tail, thicker toward head
            for (let index = 1; index < this.trailPoints.length - 4; ++index) {
                const point = this.trailPoints[index];
                const normalizedIndex = index / (this.trailPoints.length - 4);
                const lineWidth = this.linearInterpolation(normalizedIndex, this.tailWidth, this.bodyWidth);
                this.trail.lineStyle(lineWidth, color, this.alpha);
                this.trail.lineTo(point.x, point.y);
            }

            // Head: last 4 points, widest near sprite
            let count = 0;
            for (let index = this.trailPoints.length - 4; index < this.trailPoints.length; ++index) {
                const point = this.trailPoints[index];
                const normalizedCount = count++ / 4;
                const lineWidth = this.linearInterpolation(normalizedCount, this.bodyWidth, this.headWidth);
                this.trail.lineStyle(lineWidth, color, this.alpha);
                this.trail.lineTo(point.x, point.y);
            }

            this.trail.strokePath();
            this.trail.closePath();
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
