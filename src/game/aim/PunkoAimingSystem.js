import { gameConfig } from "../../config/game-config.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { getNearestIntersectionOnSegment, getRectangleSegments, intersectLineSegments } from "../../utils/line-intersections.js";

const AIM_TOP_LIMIT_Y = 60;
const PUNKO_BASE_DESIGN_Y = 530;
const LINE_START_OFFSET_Y = -35;
const AIM_BALL_RADIUS = 3;
const AIM_BALL_SPEED_PX_PER_SEC = 540;
const AIM_BALL_MAX_BOUNCES = 10;
const AIM_BURST_COUNT = 3;
const AIM_BURST_SHOT_INTERVAL_MS = 90;
const BOUNCE_POSITION_EPSILON = 0.5;
const MAX_COLLISIONS_PER_UPDATE = 4;
const AIM_BLOCKER_MAX_HEALTH = 3;

export class PunkoAimingSystem {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.aimTopLimitY = options.aimTopLimitY ?? AIM_TOP_LIMIT_Y;
        this.isAiming = false;
        this.aimLineGraphics = null;
        this.aimDebugBlockers = [];
        this.aimBalls = [];
        this.lastAimDirection = null;
        this.lastAimOrigin = null;
        this.pendingBurstEvents = [];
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
        for (const blocker of this.aimDebugBlockers) {
            blocker?.shape?.destroy?.();
        }
        this.aimDebugBlockers = [];
        this.clearAimBalls();
        this.clearPendingBurstEvents();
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
        this.stopAiming({ fireBurst: true });
    }

    onDragCancel() {
        this.stopAiming({ fireBurst: false });
    }

    update(delta) {
        if (!this.aimBalls.length) return;
        const dt = Math.max(0, delta / 1000);
        for (let i = this.aimBalls.length - 1; i >= 0; i--) {
            const ball = this.aimBalls[i];
            if (!ball?.circle?.active) {
                this.aimBalls.splice(i, 1);
                continue;
            }
            this.updateAimBall(ball, dt);
            if (ball.remove) {
                ball.circle.destroy();
                this.aimBalls.splice(i, 1);
            }
        }
    }

    createAimDebugBlockers() {
        this.aimDebugBlockers = [
            { x: 56, y: 248, width: 92, height: 34, health: AIM_BLOCKER_MAX_HEALTH, maxHealth: AIM_BLOCKER_MAX_HEALTH },
            { x: 208, y: 176, width: 96, height: 42, health: AIM_BLOCKER_MAX_HEALTH, maxHealth: AIM_BLOCKER_MAX_HEALTH },
        ].map((blocker) => {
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
            return {
                ...blocker,
                shape,
                destroyed: false,
            };
        });
    }

    getAimBlockingSegments() {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();
        const topLimitY = this.aimTopLimitY;
        const segments = [
            { start: { x: 0, y: topLimitY }, end: { x: width, y: topLimitY }, type: "top" },
            { start: { x: 0, y: topLimitY }, end: { x: 0, y: height }, type: "left" },
            { start: { x: width, y: topLimitY }, end: { x: width, y: height }, type: "right" },
        ];

        for (let index = 0; index < this.aimDebugBlockers.length; index++) {
            const blocker = this.aimDebugBlockers[index];
            if (!blocker || blocker.destroyed || blocker.health <= 0) continue;
            const blockerSegments = getRectangleSegments(blocker).map(segment => ({ ...segment, type: "blocker", blockerIndex: index }));
            segments.push(...blockerSegments);
        }

        return segments;
    }

    getBounceSegments() {
        const segments = this.getAimBlockingSegments();
        const width = screenUtils.getDesignWidth();
        segments.push({
            start: { x: 0, y: this.getBaseY() },
            end: { x: width, y: this.getBaseY() },
            type: "base",
        });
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

    stopAiming({ fireBurst = false } = {}) {
        const wasAiming = this.isAiming;
        this.isAiming = false;
        this.aimLineGraphics?.clear();
        if (fireBurst && wasAiming) {
            this.fireBurstFromLastAim();
        }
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
        const vectorLength = Math.hypot(endPoint.x - origin.x, endPoint.y - origin.y);
        if (vectorLength > 0.001) {
            this.lastAimOrigin = { ...origin };
            this.lastAimDirection = {
                x: (endPoint.x - origin.x) / vectorLength,
                y: (endPoint.y - origin.y) / vectorLength,
            };
        }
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

    fireBurstFromLastAim() {
        if (!this.lastAimDirection || !this.lastAimOrigin) {
            return;
        }
        this.clearPendingBurstEvents();
        for (let i = 0; i < AIM_BURST_COUNT; i++) {
            const delayMs = i * AIM_BURST_SHOT_INTERVAL_MS;
            const event = this.scene.time.delayedCall(delayMs, () => {
                this.spawnAimBall(this.lastAimOrigin, this.lastAimDirection);
            });
            this.pendingBurstEvents.push(event);
        }
    }

    spawnAimBall(origin, direction) {
        const circle = this.scene.add.circle(origin.x, origin.y, AIM_BALL_RADIUS, 0x72f4ff, 0.95);
        circle.setDepth(WORLD_DEPTH.PROJECTILE + 0.1);
        this.aimBalls.push({
            circle,
            position: { x: origin.x, y: origin.y },
            velocity: {
                x: direction.x * AIM_BALL_SPEED_PX_PER_SEC,
                y: direction.y * AIM_BALL_SPEED_PX_PER_SEC,
            },
            bounces: 0,
            remove: false,
        });
    }

    updateAimBall(ball, dt) {
        let remainingTime = dt;
        let collisionLoops = 0;

        while (remainingTime > 0 && collisionLoops < MAX_COLLISIONS_PER_UPDATE && !ball.remove) {
            collisionLoops += 1;
            const segmentEnd = {
                x: ball.position.x + ball.velocity.x * remainingTime,
                y: ball.position.y + ball.velocity.y * remainingTime,
            };
            const bounceSegments = this.getBounceSegments();
            const hit = this.findNearestCollision(ball.position, segmentEnd, bounceSegments);
            if (!hit) {
                ball.position = segmentEnd;
                break;
            }

            if (hit.segment.type === "base") {
                ball.remove = true;
                break;
            }
            if (hit.segment.type === "blocker") {
                this.damageBlocker(hit.segment.blockerIndex);
            }

            ball.bounces += 1;
            if (ball.bounces > AIM_BALL_MAX_BOUNCES) {
                ball.remove = true;
                break;
            }

            const reflectedVelocity = this.reflectVelocity(ball.velocity, hit.segment);
            const travelBeforeHit = Math.max(0, Math.min(1, hit.t));
            remainingTime *= (1 - travelBeforeHit);
            ball.position = {
                x: hit.x + (reflectedVelocity.x / AIM_BALL_SPEED_PX_PER_SEC) * BOUNCE_POSITION_EPSILON,
                y: hit.y + (reflectedVelocity.y / AIM_BALL_SPEED_PX_PER_SEC) * BOUNCE_POSITION_EPSILON,
            };
            ball.velocity = reflectedVelocity;
        }

        ball.circle.x = ball.position.x;
        ball.circle.y = ball.position.y;
    }

    damageBlocker(blockerIndex) {
        const blocker = this.aimDebugBlockers[blockerIndex];
        if (!blocker || blocker.destroyed || blocker.health <= 0) {
            return;
        }
        blocker.health -= 1;
        if (blocker.health <= 0) {
            blocker.destroyed = true;
            blocker.shape?.destroy?.();
            blocker.shape = null;
            return;
        }
        const healthRatio = blocker.health / blocker.maxHealth;
        const nextFillAlpha = 0.08 + healthRatio * 0.24;
        const nextStrokeAlpha = 0.4 + healthRatio * 0.45;
        if (typeof blocker.shape?.setFillStyle === "function") {
            blocker.shape.setFillStyle(0x3fc5ff, nextFillAlpha);
        }
        if (typeof blocker.shape?.setStrokeStyle === "function") {
            blocker.shape.setStrokeStyle(2, 0x3fc5ff, nextStrokeAlpha);
        }
    }

    findNearestCollision(start, end, segments) {
        let nearest = null;
        for (const segment of segments) {
            const hit = intersectLineSegments(start, end, segment.start, segment.end);
            if (!hit) continue;
            if (!nearest || hit.t < nearest.t) {
                nearest = { ...hit, segment };
            }
        }
        return nearest;
    }

    reflectVelocity(velocity, segment) {
        const sx = segment.end.x - segment.start.x;
        const sy = segment.end.y - segment.start.y;
        const segLen = Math.hypot(sx, sy);
        if (segLen < 0.001) {
            return { x: -velocity.x, y: -velocity.y };
        }
        const nx = -sy / segLen;
        const ny = sx / segLen;
        const dot = velocity.x * nx + velocity.y * ny;
        return {
            x: velocity.x - 2 * dot * nx,
            y: velocity.y - 2 * dot * ny,
        };
    }

    clearAimBalls() {
        for (const ball of this.aimBalls) {
            ball?.circle?.destroy?.();
        }
        this.aimBalls = [];
    }

    clearPendingBurstEvents() {
        for (const event of this.pendingBurstEvents) {
            event?.remove?.(false);
        }
        this.pendingBurstEvents = [];
    }
}
