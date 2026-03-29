import { WORLD_DEPTH } from "../../config/depth-config.js";
import { versionsConfig } from "../../config/game-config.js";
import { ProjectileTrail } from "../fx/ProjectileTrail.js";
import { intersectLineSegments } from "../../utils/line-intersections.js";

const RAZOR_SCALE = 0.4;
const RAZOR_DEPTH = WORLD_DEPTH.PUNKO;
const RAZOR_INITIAL_SHOT_DELAY_MS = 900;
const RAZOR_SHOT_COOLDOWN_MS = 2800;
const MUZZLE_OFFSET_X = 8;
const MUZZLE_OFFSET_Y = -25;
const MISSILE_SPEED_PX_PER_SEC = 520;
const MISSILE_RADIUS = 5;
const MISSILE_COLOR = 0xffa64d;
const MISSILE_ALPHA = 0.95;
const MISSILE_TRAIL_COLOR = 0xff080c;
const MISSILE_TRAIL_DEPTH = 1.0;
const MISSILE_HIT_DISTANCE_PX = 10;
const MISSILE_SPRITE_ASSET_KEY = "missile";
const MISSILE_SPRITE_SCALE = 0.3;
const MISSILE_SPRITE_ANGLE_OFFSET_RAD = Math.PI / 2;
const MISSILE_TURN_RATE = 3;
const MISSILE_HOMING_DELAY_MS = 300;
const MISSILE_MAX_LIFETIME_MS = 5000;
const MISSILE_SPEED_RAMP_START_PCT = 0.5;
const MISSILE_SPEED_RAMP_DURATION_MS = 2500;
const MISSILE_PROXIMITY_FUSE_RADIUS = 14;
const MISSILE_CLOSE_RANGE_PX = 100;
const MISSILE_CLOSE_RANGE_TURN_RATE_MULTIPLIER = 2.8;
const MISSILE_ARC_LATERAL_MAX = 35;
const MISSILE_ARC_OFFSET_MAX_RAD = 0.35;
const MISSILE_MEDIUM_RANGE_PX = 180;

class RazorMissile {
    constructor(scene, { x, y, blockerIndex, getTargetPosition, getCollisionSegments, onHit, initialHeadingOffsetRad = 0 }) {
        this.scene = scene;
        this.blockerIndex = blockerIndex;
        this.getTargetPosition = getTargetPosition;
        this.getCollisionSegments = getCollisionSegments;
        this.onHit = onHit;
        this.position = { x, y };
        this.destroyed = false;
        this.initialHeadingOffsetRad = initialHeadingOffsetRad;
        this.directionX = 1;
        this.directionY = 0;
        this.elapsedMs = 0;
        this.initialDistanceToTarget = Infinity;
        this.sprite = null;
        this.circle = null;
        const hasMissileSprite = this.scene.assets?.hasAsset?.(MISSILE_SPRITE_ASSET_KEY) === true;
        if (hasMissileSprite) {
            this.sprite = this.scene.imageManager?.addImageWithConfig?.({
                assetKey: MISSILE_SPRITE_ASSET_KEY,
                x,
                y,
                origin: { x: 0.5, y: 0.5 },
                depth: WORLD_DEPTH.PROJECTILE + 0.2,
                scale: MISSILE_SPRITE_SCALE,
            }) ?? null;
        }
        if (!this.sprite) {
            this.circle = this.scene.add.circle(x, y, MISSILE_RADIUS, MISSILE_COLOR, MISSILE_ALPHA);
            this.circle.setDepth(WORLD_DEPTH.PROJECTILE + 0.2);
        }
        this.trail = new ProjectileTrail({
            scene: this.scene,
            depth: MISSILE_TRAIL_DEPTH,
            color: MISSILE_TRAIL_COLOR,
        });
        this.setupInitialDirection();
    }

    setupInitialDirection() {
        const target = this.getTargetPosition?.(this.blockerIndex);
        if (!target) return;
        const dx = target.x - this.position.x;
        const dy = target.y - this.position.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= 1e-6) return;
        this.initialDistanceToTarget = distance;
        const targetAngle = Math.atan2(dy, dx);
        const startAngle = targetAngle + this.initialHeadingOffsetRad;
        this.directionX = Math.cos(startAngle);
        this.directionY = Math.sin(startAngle);
        if (this.sprite?.active) {
            this.sprite.rotation = startAngle + MISSILE_SPRITE_ANGLE_OFFSET_RAD;
        }
    }

    normalizeAngle(angle) {
        let result = angle;
        while (result > Math.PI) result -= Math.PI * 2;
        while (result < -Math.PI) result += Math.PI * 2;
        return result;
    }

    clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    update(deltaMs) {
        if (this.destroyed) {
            this.destroy();
            return;
        }
        const hasActiveSprite = this.sprite?.active !== false;
        const hasActiveCircle = this.circle?.active !== false;
        if ((!this.sprite && !this.circle) || (!hasActiveSprite && !hasActiveCircle)) {
            this.destroy();
            return;
        }
        const target = this.getTargetPosition?.(this.blockerIndex);
        if (!target) {
            this.destroy();
            return;
        }
        const dt = Math.max(0, deltaMs / 1000);
        if (dt <= 0) return;

        const dx = target.x - this.position.x;
        const dy = target.y - this.position.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= MISSILE_HIT_DISTANCE_PX) {
            this.position.x = target.x;
            this.position.y = target.y;
            if (this.sprite?.active) {
                this.sprite.x = target.x;
                this.sprite.y = target.y;
            }
            if (this.circle?.active) {
                this.circle.x = target.x;
                this.circle.y = target.y;
            }
            this.trail?.update?.(deltaMs, target.x, target.y);
            this.onHit?.(this.blockerIndex, { x: target.x, y: target.y });
            this.destroy();
            return;
        }

        const isCloseRangeShot = this.initialDistanceToTarget <= MISSILE_CLOSE_RANGE_PX;
        const canHome = this.elapsedMs >= (isCloseRangeShot ? 0 : MISSILE_HOMING_DELAY_MS);
        if (canHome && dist > 0) {
            const desiredAngle = Math.atan2(dy, dx);
            const currentAngle = Math.atan2(this.directionY, this.directionX);
            const angleDelta = this.normalizeAngle(desiredAngle - currentAngle);
            const closeTargetMultiplier = dist <= MISSILE_CLOSE_RANGE_PX ? MISSILE_CLOSE_RANGE_TURN_RATE_MULTIPLIER : 1;
            const maxTurnThisFrame = MISSILE_TURN_RATE * closeTargetMultiplier * dt;
            const turnAmount = this.clamp(angleDelta, -maxTurnThisFrame, maxTurnThisFrame);
            const newAngle = currentAngle + turnAmount;
            this.directionX = Math.cos(newAngle);
            this.directionY = Math.sin(newAngle);
        }

        const rampT = MISSILE_SPEED_RAMP_DURATION_MS > 0
            ? Math.min(1, this.elapsedMs / MISSILE_SPEED_RAMP_DURATION_MS)
            : 1;
        const speed = MISSILE_SPEED_PX_PER_SEC * (
            MISSILE_SPEED_RAMP_START_PCT + (1 - MISSILE_SPEED_RAMP_START_PCT) * rampT
        );
        const step = speed * dt;
        const dynamicFuseRadius = Math.max(MISSILE_PROXIMITY_FUSE_RADIUS, step * 0.9);
        if (dist <= dynamicFuseRadius) {
            this.position.x = target.x;
            this.position.y = target.y;
            this.onHit?.(this.blockerIndex, { x: target.x, y: target.y });
            this.destroy();
            return;
        }

        const nextPosition = {
            x: this.position.x + this.directionX * step,
            y: this.position.y + this.directionY * step,
        };
        const blockerHit = this.findNearestBlockerCollision(this.position, nextPosition);
        if (blockerHit) {
            this.position.x = blockerHit.x;
            this.position.y = blockerHit.y;
            if (this.sprite?.active) {
                this.sprite.x = blockerHit.x;
                this.sprite.y = blockerHit.y;
            }
            if (this.circle?.active) {
                this.circle.x = blockerHit.x;
                this.circle.y = blockerHit.y;
            }
            this.trail?.update?.(deltaMs, blockerHit.x, blockerHit.y);
            this.onHit?.(blockerHit.segment.blockerIndex, { x: blockerHit.x, y: blockerHit.y });
            this.destroy();
            return;
        }

        this.position.x = nextPosition.x;
        this.position.y = nextPosition.y;
        if (this.sprite?.active) {
            this.sprite.x = this.position.x;
            this.sprite.y = this.position.y;
            this.sprite.rotation = Math.atan2(this.directionY, this.directionX) + MISSILE_SPRITE_ANGLE_OFFSET_RAD;
        }
        if (this.circle?.active) {
            this.circle.x = this.position.x;
            this.circle.y = this.position.y;
        }
        this.trail?.update?.(deltaMs, this.position.x, this.position.y);
        this.elapsedMs += deltaMs;
        if (this.elapsedMs >= MISSILE_MAX_LIFETIME_MS) {
            this.destroy();
        }
    }

    findNearestBlockerCollision(start, end) {
        const segments = this.getCollisionSegments?.() ?? [];
        let nearest = null;
        for (const segment of segments) {
            if (segment?.type !== "blocker") continue;
            const hit = intersectLineSegments(start, end, segment.start, segment.end);
            if (!hit) continue;
            if (!nearest || hit.t < nearest.t) {
                nearest = { ...hit, segment };
            }
        }
        return nearest;
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.trail?.destroy?.();
        this.trail = null;
        this.scene.imageManager?.destroyImage?.(this.sprite);
        this.sprite = null;
        this.circle?.destroy?.();
        this.circle = null;
    }
}

export class RazorCompanion {
    constructor(scene, { x, y, initialFacingRight = false, atlasKey = "all-atlas", getRandomTarget, getTargetPosition, getCollisionSegments, onHitDamage }) {
        this.scene = scene;
        this.getRandomTarget = getRandomTarget;
        this.getTargetPosition = getTargetPosition;
        this.getCollisionSegments = getCollisionSegments;
        this.onHitDamage = onHitDamage;
        this.scale = RAZOR_SCALE;
        this.nextShotInMs = RAZOR_INITIAL_SHOT_DELAY_MS;
        this.missiles = [];
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;

        this.spine = this.scene.spineManager.createSpine(x, y, "razor-data", atlasKey, "idle", true);
        this.spine.setDepth(RAZOR_DEPTH);
        this.setFacing(initialFacingRight);
        this.spine.skeleton?.setSkinByName?.("bazooka");
        this.playAppearanceAnimationIfEnabled();
    }

    setFacing(facingRight) {
        if (!this.spine) return;
        this.spine.setScale(facingRight ? -this.scale : this.scale, this.scale);
    }

    getPosition() {
        if (!this.spine) return { x: 0, y: 0 };
        return { x: this.spine.x, y: this.spine.y };
    }

    getMuzzlePosition(facingRight) {
        const from = this.getPosition();
        return {
            x: from.x + (facingRight ? MUZZLE_OFFSET_X : -MUZZLE_OFFSET_X),
            y: from.y + MUZZLE_OFFSET_Y,
        };
    }

    playAttackAnimation() {
        const animationState = this.spine?.animationState;
        const skeletonData = this.spine?.skeleton?.data;
        if (!animationState || !skeletonData) return;
        const hasAttackAnimation = Boolean(skeletonData.findAnimation?.("attack_bazooka"));
        if (!hasAttackAnimation) return;
        animationState.setAnimation(0, "attack_bazooka", false);
        animationState.addAnimation(0, "idle", true, 0);
    }

    getAnimationDurationMs(animationName) {
        const animation = this.spine?.skeleton?.data?.findAnimation?.(animationName);
        if (!animation) return 0;
        return Math.max(0, animation.duration * 1000);
    }

    playAppearanceAnimationIfEnabled() {
        if (!versionsConfig.playCharacterAppearanceAnimation) return;
        if (!this.spine?.animationState) return;
        const durationMs = this.getAnimationDurationMs("appearance");
        if (durationMs <= 0) return;
        this.isInAppearanceAnimation = true;
        // Match punko-2 Razor timing behavior.
        this.appearanceTimerMs = durationMs / 1.25;
        const track = this.spine.animationState.setAnimation(0, "appearance", false);
        track.timeScale = 1.25;
        this.spine.animationState.addAnimation(0, "idle", true, 0);
    }

    updateAppearanceState(deltaMs) {
        if (!this.isInAppearanceAnimation) return;
        this.appearanceTimerMs -= deltaMs;
        if (this.appearanceTimerMs > 0) return;
        this.appearanceTimerMs = 0;
        this.isInAppearanceAnimation = false;
    }

    tryShoot() {
        const target = this.getRandomTarget?.();
        if (!target || !Number.isFinite(target?.x) || !Number.isFinite(target?.y)) {
            return;
        }
        const position = this.getPosition();
        const facingRight = target.x >= position.x;
        this.setFacing(facingRight);
        this.playAttackAnimation();
        const muzzle = this.getMuzzlePosition(facingRight);
        const arcLateral = (Math.random() * 2 - 1) * MISSILE_ARC_LATERAL_MAX;
        const initialHeadingOffsetRad = this.getAdaptiveHeadingOffsetFromArcLateral(arcLateral, muzzle, target);
        const missile = new RazorMissile(this.scene, {
            x: muzzle.x,
            y: muzzle.y,
            blockerIndex: target.blockerIndex,
            getTargetPosition: this.getTargetPosition,
            getCollisionSegments: this.getCollisionSegments,
            onHit: (blockerIndex, hitPoint) => this.onHitDamage?.(blockerIndex, hitPoint),
            initialHeadingOffsetRad,
        });
        this.missiles.push(missile);
    }

    getHeadingOffsetFromArcLateral(arcLateral) {
        const normalized = Math.max(-1, Math.min(1, arcLateral / MISSILE_ARC_LATERAL_MAX));
        return normalized * MISSILE_ARC_OFFSET_MAX_RAD;
    }

    getAdaptiveHeadingOffsetFromArcLateral(arcLateral, origin, target) {
        const baseOffset = this.getHeadingOffsetFromArcLateral(arcLateral);
        const distanceToTarget = Math.hypot((target?.x ?? 0) - origin.x, (target?.y ?? 0) - origin.y);
        if (distanceToTarget <= MISSILE_CLOSE_RANGE_PX) {
            return baseOffset * 0.15;
        }
        if (distanceToTarget <= MISSILE_MEDIUM_RANGE_PX) {
            return baseOffset * 0.5;
        }
        return baseOffset;
    }

    update(deltaMs) {
        this.updateAppearanceState(deltaMs);

        for (let i = this.missiles.length - 1; i >= 0; i--) {
            const missile = this.missiles[i];
            missile?.update?.(deltaMs);
            if (missile?.destroyed) {
                this.missiles.splice(i, 1);
            }
        }
        if (!this.spine?.active) return;
        if (this.isInAppearanceAnimation) return;

        this.nextShotInMs -= deltaMs;
        if (this.nextShotInMs > 0) {
            return;
        }
        this.nextShotInMs = RAZOR_SHOT_COOLDOWN_MS;
        this.tryShoot();
    }

    pauseSpineAnimations() {
        if (this.spine?.animationState) {
            this.spine.animationState.timeScale = 0;
        }
    }

    resumeSpineAnimations() {
        if (this.spine?.animationState) {
            this.spine.animationState.timeScale = 1;
        }
    }

    destroy() {
        for (const missile of this.missiles) {
            missile?.destroy?.();
        }
        this.missiles = [];
        this.spine?.destroy?.();
        this.spine = null;
    }
}
