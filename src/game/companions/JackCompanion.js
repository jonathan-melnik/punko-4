import { WORLD_DEPTH } from "../../config/depth-config.js";
import { versionsConfig } from "../../config/game-config.js";

const JACK_SCALE = 0.4;
const JACK_DEPTH = WORLD_DEPTH.PUNKO;
const JACK_SHOT_DAMAGE = 1;
const JACK_INITIAL_SHOT_DELAY_MS = 900;
const JACK_SHOT_COOLDOWN_MS = 1000;
const JACK_LOCK_DURATION_MS = 2000;
const JACK_FIRST_LOCK_DURATION_MS = 500;
const MUZZLE_OFFSET_X = 5;
const MUZZLE_OFFSET_Y = -20;
const TRACER_WIDTH = 2;
const TRACER_COLOR = 0xffff00;
const TRACER_ALPHA = 0.7;
const TRACER_DURATION_MS = 120;
const JACK_BULLET_ASSET_KEY = "bullet";
const JACK_BULLET_SCALE = 0.28;
const JACK_BULLET_SPEED_PX_PER_SEC = 1500;
const JACK_BULLET_DEPTH = WORLD_DEPTH.PROJECTILE + 0.25;
const JACK_BULLET_ANGLE_OFFSET_RAD = Math.PI / 2;

class JackBulletProjectile {
    constructor(scene, { from, to, hitCheckpoints = [], onCheckpointHit = null }) {
        this.scene = scene;
        this.from = { x: from.x, y: from.y };
        this.to = { x: to.x, y: to.y };
        this.onCheckpointHit = onCheckpointHit;
        this.destroyed = false;
        this.sprite = null;
        this.circle = null;
        this.progress = 0;
        this.distance = Math.hypot(this.to.x - this.from.x, this.to.y - this.from.y);
        this.durationMs = this.distance > 0
            ? Math.max(40, (this.distance / JACK_BULLET_SPEED_PX_PER_SEC) * 1000)
            : 40;
        this.dx = this.to.x - this.from.x;
        this.dy = this.to.y - this.from.y;
        this.hitCheckpoints = [...hitCheckpoints]
            .map((entry) => ({
                ...entry,
                distanceFromStart: Math.hypot(entry.hitPoint.x - this.from.x, entry.hitPoint.y - this.from.y),
            }))
            .sort((a, b) => a.distanceFromStart - b.distanceFromStart);
        this.nextCheckpointIndex = 0;

        const hasBulletSprite = this.scene.assets?.hasAsset?.(JACK_BULLET_ASSET_KEY) === true;
        if (hasBulletSprite) {
            this.sprite = this.scene.imageManager?.addImageWithConfig?.({
                assetKey: JACK_BULLET_ASSET_KEY,
                x: from.x,
                y: from.y,
                origin: { x: 0.5, y: 0.5 },
                depth: JACK_BULLET_DEPTH,
                scale: JACK_BULLET_SCALE,
            }) ?? null;
            if (this.sprite?.active) {
                this.sprite.rotation = Math.atan2(this.dy, this.dx) + JACK_BULLET_ANGLE_OFFSET_RAD;
            }
        }
        if (!this.sprite) {
            this.circle = this.scene.add.circle(from.x, from.y, 2.5, TRACER_COLOR, 0.95);
            this.circle.setDepth(JACK_BULLET_DEPTH);
        }
    }

    update(deltaMs) {
        if (this.destroyed) return;
        const previousDistance = this.distance * Math.max(0, Math.min(1, this.progress));
        this.progress += deltaMs / this.durationMs;
        const t = Math.max(0, Math.min(1, this.progress));
        const x = this.from.x + this.dx * t;
        const y = this.from.y + this.dy * t;
        const currentDistance = this.distance * t;

        while (this.nextCheckpointIndex < this.hitCheckpoints.length) {
            const checkpoint = this.hitCheckpoints[this.nextCheckpointIndex];
            if (checkpoint.distanceFromStart > currentDistance + 1e-6) {
                break;
            }
            if (checkpoint.distanceFromStart >= previousDistance - 1e-6) {
                this.onCheckpointHit?.(checkpoint);
            }
            this.nextCheckpointIndex += 1;
        }

        if (this.sprite?.active) {
            this.sprite.x = x;
            this.sprite.y = y;
        }
        if (this.circle?.active) {
            this.circle.x = x;
            this.circle.y = y;
        }
        if (t >= 1) {
            this.destroy();
        }
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.scene.imageManager?.destroyImage?.(this.sprite);
        this.sprite = null;
        this.circle?.destroy?.();
        this.circle = null;
    }
}

export class JackCompanion {
    constructor(scene, { x, y, initialFacingRight = false, atlasKey = "all-atlas", getRandomTarget, getTargetPosition, getPiercingHits, onDamage }) {
        this.scene = scene;
        this.getRandomTarget = getRandomTarget;
        this.getTargetPosition = getTargetPosition;
        this.getPiercingHits = getPiercingHits;
        this.onDamage = onDamage;
        this.scale = JACK_SCALE;
        this.nextShotInMs = JACK_INITIAL_SHOT_DELAY_MS;
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;
        this.clearTracerEvent = null;
        this.state = "idle";
        this.lockTimerMs = 0;
        this.lockTarget = null;
        this.hasCompletedFirstAttackCycle = false;
        this.projectiles = [];

        this.tracerGraphics = this.scene.add.graphics();
        this.tracerGraphics.setDepth(WORLD_DEPTH.PUNKO_KILL_PROGRESS - 1);

        this.spine = this.scene.spineManager.createSpine(x, y, "jack-data", atlasKey, "idle", true);
        this.spine.setDepth(JACK_DEPTH);
        this.setFacing(initialFacingRight);
        this.spine.skeleton?.setSkinByName?.("shotgun");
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
        // Match punko-2 Jack behavior.
        this.appearanceTimerMs = Math.max(0, durationMs - 4100);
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

    playAttackAnimation() {
        const animationState = this.spine?.animationState;
        const skeletonData = this.spine?.skeleton?.data;
        if (!animationState || !skeletonData) return;
        const hasAttackAnimation = Boolean(skeletonData.findAnimation?.("attack_laser_gun_2"));
        if (!hasAttackAnimation) return;
        animationState.setAnimation(0, "attack_laser_gun_2", false);
        animationState.addAnimation(0, "idle", true, 0);
    }

    drawTracer(from, to) {
        if (!this.tracerGraphics) return;
        this.tracerGraphics.clear();
        this.tracerGraphics.lineStyle(TRACER_WIDTH, TRACER_COLOR, TRACER_ALPHA);
        this.tracerGraphics.beginPath();
        this.tracerGraphics.moveTo(from.x, from.y);
        this.tracerGraphics.lineTo(to.x, to.y);
        this.tracerGraphics.strokePath();
        this.clearTracerEvent?.remove?.(false);
        this.clearTracerEvent = this.scene.time.delayedCall(TRACER_DURATION_MS, () => {
            this.tracerGraphics?.clear?.();
            this.clearTracerEvent = null;
        });
    }

    drawLockLine(from, to) {
        if (!this.tracerGraphics) return;
        this.clearTracerEvent?.remove?.(false);
        this.clearTracerEvent = null;
        this.tracerGraphics.clear();
        this.tracerGraphics.lineStyle(TRACER_WIDTH, TRACER_COLOR, TRACER_ALPHA);
        this.tracerGraphics.beginPath();
        this.tracerGraphics.moveTo(from.x, from.y);
        this.tracerGraphics.lineTo(to.x, to.y);
        this.tracerGraphics.strokePath();
    }

    clearLineNow() {
        this.clearTracerEvent?.remove?.(false);
        this.clearTracerEvent = null;
        this.tracerGraphics?.clear?.();
    }

    hasAnimation(animationName) {
        return Boolean(this.spine?.skeleton?.data?.findAnimation?.(animationName));
    }

    playLockAnimation() {
        const animationState = this.spine?.animationState;
        if (!animationState || !this.hasAnimation("attack_laser_gun_1")) return;
        animationState.setAnimation(0, "attack_laser_gun_1", true);
    }

    playIdleAnimation() {
        const animationState = this.spine?.animationState;
        if (!animationState || !this.hasAnimation("idle")) return;
        animationState.setAnimation(0, "idle", true);
    }

    enterLockState(target) {
        this.lockTarget = target;
        this.lockTimerMs = 0;
        this.state = "locking";
        this.playLockAnimation();
    }

    leaveLockState({ playIdle = true } = {}) {
        this.lockTarget = null;
        this.lockTimerMs = 0;
        this.state = "idle";
        if (playIdle) {
            this.playIdleAnimation();
        }
        this.clearLineNow();
    }

    tryShoot() {
        const target = this.getTargetPositionFromLockTarget();
        if (!target || !Number.isFinite(target?.x) || !Number.isFinite(target?.y)) {
            return;
        }
        const position = this.getPosition();
        const facingRight = target.x >= position.x;
        this.setFacing(facingRight);
        this.playAttackAnimation();

        const muzzle = this.getMuzzlePosition(facingRight);
        const shot = this.getPiercingHits?.(muzzle, target);
        if (!shot) {
            return;
        }
        this.hasCompletedFirstAttackCycle = true;
        this.spawnBulletProjectile(muzzle, shot.endPoint, shot.hits ?? []);
        this.drawTracer(muzzle, shot.endPoint);
    }

    spawnBulletProjectile(from, to, hits) {
        const projectile = new JackBulletProjectile(this.scene, {
            from,
            to,
            hitCheckpoints: hits,
            onCheckpointHit: (checkpoint) => {
                this.onDamage?.(checkpoint.blockerIndex, checkpoint.hitPoint, JACK_SHOT_DAMAGE);
            },
        });
        this.projectiles.push(projectile);
    }

    updateLocking(deltaMs) {
        const targetPosition = this.getTargetPositionFromLockTarget();
        if (!targetPosition) {
            const fallbackTarget = this.getRandomTarget?.();
            if (!fallbackTarget) {
                this.leaveLockState();
                this.nextShotInMs = 300;
                return;
            }
            this.enterLockState(fallbackTarget);
            return;
        }

        const position = this.getPosition();
        const facingRight = targetPosition.x >= position.x;
        this.setFacing(facingRight);
        const muzzle = this.getMuzzlePosition(facingRight);
        const lockShot = this.getPiercingHits?.(muzzle, targetPosition);
        const lockEndPoint = lockShot?.targetHitPoint ?? targetPosition;
        this.drawLockLine(muzzle, lockEndPoint);

        this.lockTimerMs += deltaMs;
        if (this.lockTimerMs < this.getCurrentLockDurationMs()) {
            return;
        }

        this.tryShoot();
        // Preserve shoot animation; tryShoot() already queues idle after attack.
        this.leaveLockState({ playIdle: false });
        this.nextShotInMs = JACK_SHOT_COOLDOWN_MS;
    }

    getTargetPositionFromLockTarget() {
        const blockerIndex = this.lockTarget?.blockerIndex;
        if (!Number.isInteger(blockerIndex)) {
            return null;
        }
        const targetPosition = this.getTargetPosition?.(blockerIndex);
        if (!targetPosition) return null;
        return {
            ...targetPosition,
            blockerIndex,
        };
    }

    update(deltaMs) {
        this.updateAppearanceState(deltaMs);

        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const projectile = this.projectiles[i];
            projectile?.update?.(deltaMs);
            if (projectile?.destroyed) {
                this.projectiles.splice(i, 1);
            }
        }

        if (!this.spine?.active) return;
        if (this.isInAppearanceAnimation) return;
        if (this.state === "locking") {
            this.updateLocking(deltaMs);
            return;
        }

        this.nextShotInMs -= deltaMs;
        if (this.nextShotInMs > 0) return;
        const target = this.getRandomTarget?.();
        if (!target) {
            this.nextShotInMs = 300;
            return;
        }
        this.enterLockState(target);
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
        this.clearLineNow();
        for (const projectile of this.projectiles) {
            projectile?.destroy?.();
        }
        this.projectiles = [];
        this.tracerGraphics?.destroy?.();
        this.tracerGraphics = null;
        this.spine?.destroy?.();
        this.spine = null;
    }

    getCurrentLockDurationMs() {
        return this.hasCompletedFirstAttackCycle ? JACK_LOCK_DURATION_MS : Math.min(JACK_FIRST_LOCK_DURATION_MS, JACK_LOCK_DURATION_MS);
    }
}
