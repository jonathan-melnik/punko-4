import { gameConfig } from "../../config/game-config.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { getNearestIntersectionOnSegment, getRectangleSegments } from "../../utils/line-intersections.js";

const AIM_TOP_LIMIT_Y = 60;
const PUNKO_BASE_DESIGN_Y = 530;
const LINE_START_OFFSET_Y = -35;

export class PunkoAimingSystem {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.aimTopLimitY = options.aimTopLimitY ?? AIM_TOP_LIMIT_Y;
        this.isAiming = false;
        this.aimLineGraphics = null;
        this.aimDebugBlockers = [];
        this.aimDebugBlockerShapes = [];
    }

    initialize() {
        this.aimLineGraphics = this.scene.add.graphics();
        this.aimLineGraphics.setDepth(WORLD_DEPTH.PUNKO_KILL_PROGRESS + 2);
        this.createAimDebugBlockers();
    }

    destroy() {
        this.stopAiming();
        if (this.aimLineGraphics) {
            this.aimLineGraphics.destroy();
            this.aimLineGraphics = null;
        }
        for (const shape of this.aimDebugBlockerShapes) {
            shape?.destroy?.();
        }
        this.aimDebugBlockerShapes = [];
        this.aimDebugBlockers = [];
    }

    handlePointerDown(pointer) {
        if (!this.scene.punko || !this.scene.isPlayerInteractionAllowed()) {
            return;
        }
        this.startAiming(pointer);
    }

    handlePointerMove(pointer) {
        if (!this.isAiming) return;
        this.updateAimLine(pointer);
    }

    handlePointerUp() {
        this.stopAiming();
    }

    onDragCancel() {
        this.stopAiming();
    }

    createAimDebugBlockers() {
        this.aimDebugBlockers = [
            { x: 56, y: 248, width: 92, height: 34 },
            { x: 208, y: 176, width: 96, height: 42 },
        ];

        this.aimDebugBlockerShapes = this.aimDebugBlockers.map((blocker) => {
            const shape = this.scene.shapeManager.addRectangle({
                x: blocker.x + blocker.width / 2,
                y: blocker.y + blocker.height / 2,
                width: blocker.width,
                height: blocker.height,
                fillColor: 0x3fc5ff,
                fillAlpha: 0.2,
                depth: WORLD_DEPTH.PUNKO,
            });
            if (typeof shape.setStrokeStyle === "function") {
                shape.setStrokeStyle(2, 0x3fc5ff, 0.85);
            }
            return shape;
        });
    }

    getAimBlockingSegments() {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();
        const topLimitY = this.aimTopLimitY;
        const segments = [
            { start: { x: 0, y: topLimitY }, end: { x: width, y: topLimitY } },
            { start: { x: 0, y: topLimitY }, end: { x: 0, y: height } },
            { start: { x: width, y: topLimitY }, end: { x: width, y: height } },
        ];

        for (const blocker of this.aimDebugBlockers) {
            segments.push(...getRectangleSegments(blocker));
        }

        return segments;
    }

    getBaseY() {
        return PUNKO_BASE_DESIGN_Y + gameConfig.baseAreaOffsetY;
    }

    startAiming(pointer) {
        const pointerY = pointer.worldY ?? pointer.y;
        if (pointerY >= this.getBaseY()) {
            this.stopAiming();
            return;
        }
        this.isAiming = true;
        this.updateAimLine(pointer);
    }

    stopAiming() {
        this.isAiming = false;
        this.aimLineGraphics?.clear();
    }

    updateAimLine(pointer) {
        if (!this.aimLineGraphics || !this.scene.punko) {
            return;
        }

        const punkoPos = this.scene.punko.getPosition();
        const origin = { x: punkoPos.x, y: punkoPos.y + LINE_START_OFFSET_Y };
        const pointerX = pointer.worldX ?? pointer.x;
        const pointerY = pointer.worldY ?? pointer.y;
        if (pointerY >= this.getBaseY()) {
            this.aimLineGraphics.clear();
            return;
        }

        const endPoint = this.computeAimEndPoint(origin, { x: pointerX, y: pointerY });
        this.drawAimLine(origin, endPoint);
    }

    computeAimEndPoint(origin, target) {
        const clampedTargetY = Math.max(this.aimTopLimitY, Math.min(target.y, origin.y - 1));
        const dx = target.x - origin.x;
        const dy = clampedTargetY - origin.y;
        const length = Math.hypot(dx, dy);
        if (length < 0.001) {
            return { x: origin.x, y: origin.y };
        }

        const directionX = dx / length;
        const directionY = dy / length;
        const rayDistance = Math.max(screenUtils.getDesignWidth(), screenUtils.getDesignHeight()) * 3;
        const farPoint = {
            x: origin.x + directionX * rayDistance,
            y: origin.y + directionY * rayDistance,
        };

        const hit = getNearestIntersectionOnSegment(origin, farPoint, this.getAimBlockingSegments());
        if (hit) {
            return { x: hit.x, y: hit.y };
        }

        return farPoint;
    }

    drawAimLine(start, end) {
        if (!this.aimLineGraphics) return;
        this.aimLineGraphics.clear();
        this.aimLineGraphics.lineStyle(3, 0x72f4ff, 0.95);
        this.aimLineGraphics.beginPath();
        this.aimLineGraphics.moveTo(start.x, start.y);
        this.aimLineGraphics.lineTo(end.x, end.y);
        this.aimLineGraphics.strokePath();
        this.aimLineGraphics.fillStyle(0x72f4ff, 1);
        this.aimLineGraphics.fillCircle(end.x, end.y, 4);
    }
}
