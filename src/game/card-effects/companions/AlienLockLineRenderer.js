import { eventBus, events } from "../../eventBus.js";

const TARGET_OFFSET_Y = -10;

export class AlienLockLineRenderer {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.lineWidth = options.lineWidth ?? 5;
        this.baseColor = options.baseColor ?? 0x60ff00;
        this.depth = options.depth ?? 15;
        this.arcSegments = options.arcSegments ?? 16;
        this.arcControlBaseOffsetY = options.arcControlBaseOffsetY ?? 20;
        this.arcControlScaleByDistance = options.arcControlScaleByDistance ?? 0.15;
        this.targetOffsetY = options.targetOffsetY ?? TARGET_OFFSET_Y;

        this.layers = options.layers ?? [
            { widthMultiplier: 1.7, color: 0x1f5f00, alpha: 0.3 },
            // { widthMultiplier: 1.15, color: 0x4ed400, alpha: 0.55 },
            { widthMultiplier: 0.7, color: this.baseColor, alpha: 0.9 },
            { widthMultiplier: 0.3, color: 0xffffff, alpha: 1 },
        ];

        this.graphics = this.scene.add.graphics();
        this.graphics.setDepth(this.depth);
        eventBus.emit(events.gameObject.created, this.graphics, false);
    }

    draw({ from, facingRight, primary, extras = [], getMuzzlePosition }) {
        if (!this.graphics || !primary || !getMuzzlePosition) return;

        const muzzle = getMuzzlePosition(from, facingRight);
        const primaryPoint = { x: primary.x, y: primary.y + this.targetOffsetY };
        const control = this.getArcControlPoint(muzzle, primaryPoint);

        this.graphics.clear();
        for (const layer of this.layers) {
            this.drawLayer(muzzle, control, primaryPoint, extras, layer);
        }
    }

    drawLayer(muzzle, control, primaryPoint, extras, layer) {
        this.graphics.lineStyle(this.lineWidth * layer.widthMultiplier, layer.color, layer.alpha);
        this.graphics.beginPath();
        this.graphics.moveTo(muzzle.x, muzzle.y);
        this.drawQuadraticArc(muzzle, control, primaryPoint);

        for (const extra of extras) {
            const extraPoint = { x: extra.x, y: extra.y + this.targetOffsetY };
            this.graphics.moveTo(primaryPoint.x, primaryPoint.y);
            this.graphics.lineTo(extraPoint.x, extraPoint.y);
        }

        this.graphics.strokePath();
    }

    drawQuadraticArc(start, control, end) {
        for (let i = 1; i <= this.arcSegments; i++) {
            const t = i / this.arcSegments;
            const inv = 1 - t;
            const x = (inv * inv * start.x) + (2 * inv * t * control.x) + (t * t * end.x);
            const y = (inv * inv * start.y) + (2 * inv * t * control.y) + (t * t * end.y);
            this.graphics.lineTo(x, y);
        }
    }

    getArcControlPoint(start, end) {
        const midX = (start.x + end.x) * 0.5;
        const midY = (start.y + end.y) * 0.5;
        const distance = Math.hypot(end.x - start.x, end.y - start.y);
        const lift = this.arcControlBaseOffsetY + (distance * this.arcControlScaleByDistance);
        return { x: midX, y: midY - lift };
    }

    clear() {
        if (this.graphics) this.graphics.clear();
    }

    destroy() {
        if (!this.graphics) return;
        this.graphics.destroy();
        this.graphics = null;
    }
}
