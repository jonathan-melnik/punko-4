import { WORLD_DEPTH } from "../../config/depth-config.js";
import { versionsConfig } from "../../config/game-config.js";

const JACK_SCALE = 0.4;
const JACK_DEPTH = WORLD_DEPTH.PUNKO;
const JACK_SHOT_DAMAGE = 1;
const JACK_INITIAL_SHOT_DELAY_MS = 1200;
const JACK_SHOT_COOLDOWN_MS = 2800;
const JACK_LOCK_DURATION_MS = 1200;
const MUZZLE_OFFSET_X = 5;
const MUZZLE_OFFSET_Y = -20;
const TRACER_WIDTH = 2;
const TRACER_COLOR = 0xffff00;
const TRACER_ALPHA = 0.7;
const TRACER_DURATION_MS = 120;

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

    leaveLockState() {
        this.lockTarget = null;
        this.lockTimerMs = 0;
        this.state = "idle";
        this.playIdleAnimation();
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
        this.drawTracer(muzzle, shot.endPoint);
        for (const hit of shot.hits ?? []) {
            this.onDamage?.(hit.blockerIndex, hit.hitPoint, JACK_SHOT_DAMAGE);
        }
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
        this.drawLockLine(muzzle, targetPosition);

        this.lockTimerMs += deltaMs;
        if (this.lockTimerMs < JACK_LOCK_DURATION_MS) {
            return;
        }

        this.tryShoot();
        this.leaveLockState();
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
        this.tracerGraphics?.destroy?.();
        this.tracerGraphics = null;
        this.spine?.destroy?.();
        this.spine = null;
    }
}
