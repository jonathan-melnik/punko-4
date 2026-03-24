// -------------------------------------------------
// Punko - Player character that shoots at zombies (TargetedShooter).
// -------------------------------------------------

import { gameState } from "../game-state.js";
import { gameConfig, versionsConfig } from "../../config/game-config.js";
import { getPunkoBaseDamage } from "../../config/damage-config.js";
import { PunkoKillProgressBar } from "./PunkoKillProgressBar.js";
import { soundManager } from "../../managers/sound-manager.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";

const PUNKO_BASE_COOLDOWN_MS = 450;

export class Punko {
    constructor(scene) {
        this.scale = 0.4;
        // Position in design coordinates (180, 537)
        const punkoX = 180;
        const punkoY = 560 + gameConfig.baseAreaOffsetY;

        this.scene = scene;

        this.spine = scene.spineManager.createSpine(punkoX, punkoY, "punko-data", "all-atlas", "idle_shotgun", true);
        this.spine.setScale(this.scale);
        this.spine.setDepth(WORLD_DEPTH.PUNKO);
        this.spine.skeleton.setSkinByName("shotgun");

        this.shootingEnabled = true;
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;
        this.isDead = false;
        this.killProgressBar = null;
        this.baseAnimationName = "idle_shotgun";
        this.movementAnimationHoldMs = 0;
        this.movementAnimationHoldDurationMs = 120;
        this.shootLowerBodyHoldMs = 0;
        this.shootLowerBodyHoldDurationMs = 140;
        this.isFacingRight = false;
        this.lastX = punkoX;
        /** After a 3-shot burst, Punko walks to this design X; null when idle. */
        this.walkTargetX = null;
        this.baseWalkSpeedPxPerSec = 300;
        this.baseWalkEdgePaddingPx = 28;
        this.attackOverlayAnimationName =
            this.getAnimationDurationMs("attack_shotgun_upper_only") > 0
                ? "attack_shotgun_upper_only"
                : "attack_shotgun";

        // this.createKillProgressBar();
        this.playAppearanceAnimationIfEnabled();
    }

    createKillProgressBar() {
        if (!this.spine) return;
        this.killProgressBar = new PunkoKillProgressBar(this.scene, this.spine.x, this.spine.y);
    }

    onZombieKilled() {
        return this.killProgressBar?.onZombieKilled() ?? false;
    }

    onBoostersMenuClosed() {
        this.killProgressBar?.onBoostersMenuClosed();
    }

    getProgressLevel() {
        return this.killProgressBar?.getProgressLevel?.() ?? 0;
    }

    playAppearanceAnimationIfEnabled() {
        if (!versionsConfig.playPunkoAppearanceAnimation) return;
        if (!this.spine?.animationState) return;
        const durationMs = this.getAnimationDurationMs("appearance");
        if (durationMs <= 0) return;
        this.isInAppearanceAnimation = true;
        this.appearanceTimerMs = durationMs;
        this.spine.animationState.setAnimation(0, "appearance", false);
        this.spine.animationState.addAnimation(0, "idle", true, 0);
    }

    getAnimationDurationMs(animationName) {
        const animation = this.spine?.skeleton?.data?.findAnimation?.(animationName);
        if (!animation) return 0;
        return Math.max(0, animation.duration * 1000);
    }

    updateAppearanceState(delta) {
        if (!this.isInAppearanceAnimation) return;
        this.appearanceTimerMs -= delta;
        if (this.appearanceTimerMs > 0) return;
        this.appearanceTimerMs = 0;
        this.isInAppearanceAnimation = false;
    }

    getDesiredBaseAnimationName() {
        if (this.walkTargetX !== null) return "walk_lower_only";
        if (this.movementAnimationHoldMs > 0) return "walk_lower_only";
        if (this.shootLowerBodyHoldMs > 0) return "attack_shotgun_lower_only";
        return "idle_shotgun";
    }

    updateBaseAnimation() {
        if (!this.spine?.animationState || this.isDead || this.isInAppearanceAnimation) return;
        const currentEntry = this.spine.animationState.getCurrent?.(0);
        const currentAnimationName = currentEntry?.animation?.name ?? this.baseAnimationName;
        const isCurrentBaseAnimation =
            currentAnimationName === "idle_shotgun" ||
            currentAnimationName === "walk_lower_only" ||
            currentAnimationName === "attack_shotgun_lower_only";
        if (!isCurrentBaseAnimation) return;
        const nextAnimationName = this.getDesiredBaseAnimationName();
        if (currentAnimationName === nextAnimationName) {
            this.baseAnimationName = nextAnimationName;
            return;
        }
        this.spine.animationState.setAnimation(0, nextAnimationName, true);
        this.baseAnimationName = nextAnimationName;
    }

    /**
     * Called by shooters when they want to fire: set facing and play attack animation.
     * Set playShootSound false to retrigger only the anim (e.g. extra pellets in a burst).
     */
    onRequestShoot({ facingRight, playAttackAnimation, playShootSound = true }) {
        if (!this.spine || this.isInAppearanceAnimation || this.isDead || !this.shootingEnabled) return;
        if (typeof facingRight === "boolean") {
            this.setFacingDirection(facingRight);
        }
        if (playAttackAnimation && this.spine.animationState) {
            this.shootLowerBodyHoldMs = this.shootLowerBodyHoldDurationMs;
            this.spine.animationState.setAnimation(1, this.attackOverlayAnimationName, false);
            if (typeof this.spine.animationState.addEmptyAnimation === "function") {
                this.spine.animationState.addEmptyAnimation(1, 0.08, 0);
            }
            if (playShootSound) {
                soundManager.playSound("sfx/punko/shoot-8", { volume: 0.2 });
            }
        }
    }

    getPosition() {
        if (!this.spine) return { x: 0, y: 0 };
        return { x: this.spine.x, y: this.spine.y };
    }

    setFacingDirection(facingRight) {
        if (!this.spine) return;
        this.isFacingRight = facingRight;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
    }

    /**
     * Set Punko's X position (follows touch/mouse). Y stays fixed.
     */
    isWalkingInBase() {
        return this.walkTargetX !== null;
    }

    /**
     * Walk smoothly to a random X along the base (design space). No-op if already there.
     */
    beginWalkToRandomBasePosition() {
        if (!this.spine || this.isDead) return;
        const w = screenUtils.getDesignWidth();
        const pad = this.baseWalkEdgePaddingPx;
        const minX = pad;
        const maxX = Math.max(pad, w - pad);
        let targetX = minX + Math.random() * (maxX - minX);
        const currentX = this.spine.x;
        if (Math.abs(targetX - currentX) < 4) {
            targetX = currentX < w * 0.5 ? maxX : minX;
        }
        this.walkTargetX = targetX;
        this.setFacingDirection(targetX > currentX);
        this.updateBaseAnimation();
    }

    updateWalkInBase(delta) {
        if (this.walkTargetX === null || !this.spine || this.isDead) return;
        const targetX = this.walkTargetX;
        const currentX = this.spine.x;
        const dx = targetX - currentX;
        const dt = Math.max(0, delta / 1000);
        const step = this.baseWalkSpeedPxPerSec * dt;
        if (Math.abs(dx) <= step) {
            this.spine.x = targetX;
            this.lastX = targetX;
            this.walkTargetX = null;
        } else {
            const nextX = currentX + Math.sign(dx) * step;
            this.spine.x = nextX;
            this.lastX = nextX;
            this.setFacingDirection(dx > 0);
        }
        this.movementAnimationHoldMs = this.movementAnimationHoldDurationMs;
        this.killProgressBar?.updatePosition(this.spine.x, this.spine.y);
    }

    setX(designX) {
        if (!this.spine || this.isDead || this.walkTargetX !== null) return;
        const minX = 0;
        const maxX = screenUtils.getDesignWidth();
        const clampedX = Math.max(minX, Math.min(maxX, designX));
        const deltaX = clampedX - this.lastX;
        if (Math.abs(deltaX) > 0.5) {
            this.movementAnimationHoldMs = this.movementAnimationHoldDurationMs;
            this.setFacingDirection(deltaX > 0);
        }
        this.spine.x = clampedX;
        this.lastX = clampedX;
        this.killProgressBar?.updatePosition(this.spine.x, this.spine.y);
        this.updateBaseAnimation();
    }

    playDieAnimation() {
        this.isDead = true;
        this.shootingEnabled = false;
        if (this.spine?.animationState) {
            this.spine.animationState.setAnimation(0, "die", false);
        }
    }

    playDamagedAnimation() {
        if (!this.spine?.animationState || this.isDead || this.isInAppearanceAnimation) return;
        this.spine.animationState.setAnimation(0, "damaged", false);
        this.spine.animationState.addAnimation(0, this.getDesiredBaseAnimationName(), true, 0);
    }

    playLevelUpAnimation() {
        if (!this.spine?.animationState || this.isDead || this.isInAppearanceAnimation) return;
        this.spine.animationState.setAnimation(0, "level_up", false);
        this.spine.animationState.addAnimation(0, this.getDesiredBaseAnimationName(), true, 0);
    }

    update(delta) {
        if (this.isDead) {
            return;
        }
        this.updateAppearanceState(delta);
        if (this.movementAnimationHoldMs > 0) {
            this.movementAnimationHoldMs = Math.max(0, this.movementAnimationHoldMs - delta);
        }
        if (this.shootLowerBodyHoldMs > 0) {
            this.shootLowerBodyHoldMs = Math.max(0, this.shootLowerBodyHoldMs - delta);
        }
        this.updateWalkInBase(delta);
        this.updateBaseAnimation();
        const punkoPosition = this.getPosition();
        this.killProgressBar?.updatePosition(punkoPosition.x, punkoPosition.y);
    }

    destroy() {
        this.killProgressBar?.destroy();
        this.killProgressBar = null;
    }
}
