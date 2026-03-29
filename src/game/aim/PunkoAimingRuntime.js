import { gameConfig } from "../../config/game-config.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { getNearestIntersectionOnSegment, intersectLineSegments } from "../../utils/line-intersections.js";
import { eventBus, events } from "../events/eventBus.js";
import { BlockerManager } from "./BlockerManager.js";
import { ProjectileTrail } from "../fx/ProjectileTrail.js";

const AIM_TOP_LIMIT_Y = 60;
const PUNKO_BASE_DESIGN_Y = 530;
const LINE_START_OFFSET_Y = -35;
const AIM_BALL_RADIUS = 4.5;
const AIM_BALL_SPEED_PX_PER_SEC = 540;
const AIM_BALL_MAX_BOUNCES = 10;
const AIM_BURST_COUNT = 3;
const AIM_BURST_SHOT_INTERVAL_MS = 90;
const BOUNCE_POSITION_EPSILON = 0.5;
/** Extra margin beyond design bounds so balls are clearly off-screen before removal. */
const AIM_BALL_OFFSCREEN_MARGIN_PX = 8;
/** Kill balls stuck in endless bounce loops. */
const AIM_BALL_MAX_LIFETIME_MS = 10_000;
const MAX_COLLISIONS_PER_UPDATE = 4;

export class PunkoAimingRuntime {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.aimTopLimitY = options.aimTopLimitY ?? AIM_TOP_LIMIT_Y;
        this.isAiming = false;
        this.aimLineGraphics = null;
        this.aimBalls = [];
        this.lastAimDirection = null;
        this.lastAimOrigin = null;
        this.pendingBurstEvents = [];
        /** After a burst, walk once `aimBalls` is empty (all balls resolved or off-screen). */
        this.pendingBaseWalkAfterBallsClear = false;
        this.blockerManager = null;
        this.blockerBreachFailed = false;
    }

    initialize() {
        this.aimLineGraphics = this.scene.add.graphics();
        this.aimLineGraphics.setDepth(WORLD_DEPTH.PUNKO_KILL_PROGRESS + 2);
        this.blockerManager = new BlockerManager(this.scene, {
            topY: this.aimTopLimitY,
            getBaseY: () => this.getBaseY(),
        });
        this.blockerManager.initialize();
    }

    destroy() {
        this.stopAiming();
        this.aimLineGraphics?.destroy?.();
        this.aimLineGraphics = null;
        this.blockerManager?.destroy?.();
        this.blockerManager = null;
        this.clearAimBalls();
        this.clearPendingBurstEvents();
        this.clearPendingBaseWalk();
    }

    hasActiveAimBalls() {
        return this.aimBalls.length > 0;
    }

    isBallOutsideDesignView(pos) {
        const m = AIM_BALL_RADIUS + AIM_BALL_OFFSCREEN_MARGIN_PX;
        const w = screenUtils.getDesignWidth();
        const h = screenUtils.getDesignHeight();
        return pos.x < -m || pos.x > w + m || pos.y < -m || pos.y > h + m;
    }

    handlePointerDown(pointer) {
        if (!this.scene.punko || !this.scene.isPlayerInteractionAllowed()) {
            return;
        }
        if (this.scene.punko.isWalkingInBase?.()) {
            return;
        }
        if (this.hasActiveAimBalls()) {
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
        const blockerUpdateResult = this.blockerManager?.update?.(delta) ?? { reachedBase: false };
        if (blockerUpdateResult.reachedBase) {
            this.triggerFailFromBlockerBreach();
        }
        if (this.blockerBreachFailed) {
            return;
        }
        if (this.aimBalls.length) {
            const dt = Math.max(0, delta / 1000);
            for (let i = this.aimBalls.length - 1; i >= 0; i--) {
                const ball = this.aimBalls[i];
                if (!ball?.circle?.active) {
                    ball?.trail?.destroy?.();
                    this.aimBalls.splice(i, 1);
                    continue;
                }
                ball.ageMs = (ball.ageMs ?? 0) + delta;
                if (ball.ageMs >= AIM_BALL_MAX_LIFETIME_MS) {
                    ball.remove = true;
                } else {
                    this.updateAimBall(ball, dt);
                }
                if (ball.remove) {
                    ball?.trail?.destroy?.();
                    ball.circle.destroy();
                    this.aimBalls.splice(i, 1);
                }
            }
        }
        this.maybeBeginWalkAfterBallsClear();
    }

    triggerFailFromBlockerBreach() {
        if (this.blockerBreachFailed) return;
        this.blockerBreachFailed = true;
        this.stopAiming({ fireBurst: false });
        this.clearAimBalls();
        this.clearPendingBurstEvents();
        this.clearPendingBaseWalk();
        this.scene.isGameOver = true;
        this.scene.isPaused = true;
        this.scene.punko?.playDieAnimation?.();
        this.scene.uiManager?.showFailScreen?.();
        eventBus.emit(events.game.gamePaused);
    }

    maybeBeginWalkAfterBallsClear() {
        if (!this.pendingBaseWalkAfterBallsClear || this.aimBalls.length > 0) {
            return;
        }
        this.pendingBaseWalkAfterBallsClear = false;
        this.scene.punko?.beginWalkToRandomBasePosition?.();
    }

    getBaseY() {
        return PUNKO_BASE_DESIGN_Y + gameConfig.baseAreaOffsetY;
    }

    getAimBlockingSegments() {
        return this.blockerManager?.getCollisionSegments?.() ?? [];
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
        const punko = this.scene.punko;
        const facingRight = this.lastAimDirection.x > 0;
        this.clearPendingBurstEvents();
        for (let i = 0; i < AIM_BURST_COUNT; i++) {
            const delayMs = i * AIM_BURST_SHOT_INTERVAL_MS;
            const event = this.scene.time.delayedCall(delayMs, () => {
                punko?.onRequestShoot?.({
                    facingRight,
                    playAttackAnimation: true,
                    playShootSound: i === 0,
                });
                this.spawnAimBall(this.lastAimOrigin, this.lastAimDirection);
                if (i === AIM_BURST_COUNT - 1) {
                    this.pendingBaseWalkAfterBallsClear = true;
                }
            });
            this.pendingBurstEvents.push(event);
        }
    }

    spawnAimBall(origin, direction) {
        const circle = this.scene.add.circle(origin.x, origin.y, AIM_BALL_RADIUS, 0x72f4ff, 0.95);
        circle.setDepth(WORLD_DEPTH.PROJECTILE + 0.1);
        const trail = new ProjectileTrail({
            scene: this.scene,
            depth: WORLD_DEPTH.PROJECTILE_TRAIL_MAGIC,
            color: 0x072f4ff,
            alpha: 0.7,
            updateInterval: 14,
            pointLifetime: 7,
            decayRate: 0.55 * 60,
            tailWidth: 0.8,
            bodyWidth: AIM_BALL_RADIUS * 0.9,
            headWidth: AIM_BALL_RADIUS * 1.35,
        });
        this.aimBalls.push({
            circle,
            trail,
            position: { x: origin.x, y: origin.y },
            velocity: {
                x: direction.x * AIM_BALL_SPEED_PX_PER_SEC,
                y: direction.y * AIM_BALL_SPEED_PX_PER_SEC,
            },
            bounces: 0,
            remove: false,
            ageMs: 0,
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
            const hit = this.findNearestCollision(ball.position, segmentEnd, this.getBounceSegments());
            if (!hit) {
                ball.position = segmentEnd;
                break;
            }

            if (hit.segment.type === "base") {
                ball.remove = true;
                break;
            }

            if (hit.segment.type === "blocker") {
                this.blockerManager?.applyBlockerHit?.(hit.segment.blockerIndex, { x: hit.x, y: hit.y });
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
        ball.trail?.update?.(dt * 1000, ball.position.x, ball.position.y);

        if (!ball.remove && this.isBallOutsideDesignView(ball.position)) {
            ball.remove = true;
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
            ball?.trail?.destroy?.();
            ball?.circle?.destroy?.();
        }
        this.aimBalls = [];
        this.pendingBaseWalkAfterBallsClear = false;
    }

    clearPendingBurstEvents() {
        for (const event of this.pendingBurstEvents) {
            event?.remove?.(false);
        }
        this.pendingBurstEvents = [];
    }

    clearPendingBaseWalk() {
        this.pendingBaseWalkAfterBallsClear = false;
    }
}
