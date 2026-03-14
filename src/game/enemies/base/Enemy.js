// -------------------------------------------------
// Enemy - Base class for all enemies
// -------------------------------------------------

import { versionsConfig } from "../../../config/game-config.js";

let id = 0;
export class Enemy {
    constructor(scene, x, y) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.id = null; // clases that inherit from Enemy should set this
        this.speed = 0;
        this.isActive = true;
        this.isDead = false; // Track if enemy is dead (may still be animating)
        this.deathReported = false; // True once scene has been notified about this death
        this.health = 500;
        this.xpValue = 10;
        this.damagePerHit = 1;
        this.scriptId = null; // ID of the script that spawned this enemy
        this.isFlipped = Math.random() < 0.5;
        this._stopped = false;
        this.slowPct = 0;
        this.slowUntilMs = 0;
        this.slowEffectSpine = null;

        // Rectangle used only for walking collision with towers (subclasses can override)
        this.walkArea = { width: 40, height: 60 };
        // Cause of death when playing a death animation: 'normal' | 'electricity' | 'fire' | null
        this.deathCause = null;
    }

    /**
     * Get walkArea bounds in design coordinates (centered on this.x, this.y).
     * Used only for walking collision with towers.
     * @returns {{ left: number, right: number, top: number, bottom: number }} Axis-aligned rectangle bounds
     */
    getWalkAreaBounds() {
        if (!this.walkArea) {
            return null;
        }
        const hw = this.walkArea.width / 2;
        const hh = this.walkArea.height / 2;
        return {
            left: this.x - hw,
            right: this.x + hw,
            top: this.y - hh,
            bottom: this.y + hh,
        };
    }

    create() { }

    update(delta) {
        if (!this.isActive || !this.spine) {
            return;
        }
    }

    destroy() {
        this.clearSlowEffect();
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
        this.slowPct = 0;
        this.slowUntilMs = 0;
        this.isActive = false;
    }

    shouldRemove() {
        return !this.isActive;
    }

    showDamageEffects(damage, actualDamage, showHitEffect = true) {
        if (this.scene.effectsManager && actualDamage > 0) {
            if (versionsConfig.showDamageNumbers) {
                this.scene.effectsManager.showDamageNumber(this.x, this.y, damage);
            }
            // Only show hit effect if enemy survives the hit
            if (showHitEffect) {
                this.scene.effectsManager.showHitEffect(this.x, this.y);
            }
        }
    }

    onHit(damage) {
        if (!this.isActive || !this.spine) {
            return 0;
        }

        if (this.isDying()) {
            return 0;
        }

        const actualDamage = Math.min(damage, this.health);
        this.health -= actualDamage;

        this.showDamageEffects(damage, actualDamage);

        if (this.health <= 0) {
            this.isDead = true; // Mark as dead immediately
            this.destroy();
        }

        return actualDamage;
    }

    // Scales from 0 to normal size with a bounce effect
    playSpawnAnimation() {
        this.playTweenSpawnAnimation();
    }

    /**
     * Play a tween-based spawn animation (scale up with bounce effect)
     * Can be called by subclasses that need tween animation instead of spine animation
     * @param {boolean} playWalkAnimation - Whether to play walk animation after spawn completes (default: false)
     */
    playTweenSpawnAnimation(playWalkAnimation = false) {
        if (!this.spine || !this.isActive) {
            return;
        }

        this.applyFlip(this.isFlipped);

        const originalScaleX = this.spine.scaleX;
        const originalScaleY = this.spine.scaleY;
        this.canWalk = false;

        this.spine.setScale(0, 0);

        // Fallback timeout to ensure canWalk is set to true even if tween doesn't complete
        // This prevents zombies from being stuck unable to move
        const fallbackTimer = this.scene.time.delayedCall(500, () => {
            if (this.isActive && this.canWalk === false) {
                this.canWalk = true;
            }
        });

        this.scene.tweens.add({
            targets: this.spine,
            scaleX: originalScaleX * 1.6, // Slightly overshoot
            scaleY: originalScaleY * 1.6,
            duration: 100,
            ease: "Sine.easeOut",
            onComplete: () => {
                if (this.spine && this.isActive) {
                    this.scene.tweens.add({
                        targets: this.spine,
                        scaleX: originalScaleX,
                        scaleY: originalScaleY,
                        duration: 200,
                        ease: "Sine.easeIn",
                        onComplete: () => {
                            if (fallbackTimer) {
                                this.scene.time.removeEvent(fallbackTimer);
                            }
                        },
                    });
                    this.canWalk = true;
                    if (playWalkAnimation && this.playAnimation) {
                        this.playAnimation("walk", true);
                    }
                } else {
                    if (fallbackTimer) {
                        this.scene.time.removeEvent(fallbackTimer);
                    }
                }
            },
        });
    }

    /**
     * Apply or re-apply the horizontal flip using negative scaleX
     */
    applyFlip(value) {
        this.isFlipped = value;
        if (this.spine) {
            const currentScaleY = this.spine.scaleY;
            const currentScaleX = this.isFlipped ? -Math.abs(this.spine.scaleX) : Math.abs(this.spine.scaleX);
            this.spine.setScale(-currentScaleX, currentScaleY);
        }
    }

    /**
     * Whether the enemy is currently playing a death animation (dead but not yet destroyed).
     * While true, the enemy cannot move, attack, or be affected by tower-block logic.
     * @returns {boolean}
     */
    isDying() {
        return this.deathCause != null;
    }

    /**
     * Mark the enemy as dead and starting a death animation. Sets deathCause, isDead, health to 0.
     * Subclasses call this (or startDeathAnimation) when beginning any death animation.
     * @param {string} cause - Cause of death: 'normal' | 'electricity' | 'fire'
     */
    beginDeath(cause) {
        this.clearSlowEffect();
        this.deathCause = cause;
        this.isDead = true;
        this.health = 0;
    }

    isStopped() {
        return this._stopped;
    }

    setStopped(value) {
        this._stopped = value;
    }

    applySlow(slowPct, durationMs) {
        if (!this.isActive || this.isDead) {
            return;
        }
        const pct = Math.max(0, Math.min(95, slowPct ?? 0));
        const duration = Math.max(0, durationMs ?? 0);
        if (pct <= 0 || duration <= 0) {
            return;
        }

        const now = this.scene?.time?.now ?? 0;
        this.slowPct = Math.max(this.slowPct, pct);
        this.slowUntilMs = Math.max(this.slowUntilMs, now + duration);
        this.ensureSlowEffect();
    }

    getEffectiveSpeed() {
        if (this.isSlowed()) {
            return this.speed * 0.5;
        }

        this.slowPct = 0;
        this.slowUntilMs = 0;
        this.clearSlowEffect();
        return this.speed;
    }

    isSlowed() {
        const now = this.scene?.time?.now ?? 0;
        return now <= this.slowUntilMs && this.slowPct > 0;
    }

    getSlowAnimationTimeScale() {
        return this.isSlowed() ? 0.5 : 1;
    }

    updateSlowAnimationState() {
        if (!this.spine?.animationState) {
            return;
        }
        this.spine.animationState.timeScale = this.getSlowAnimationTimeScale();
    }

    updateSlowVisualState() {
        if (!this.isActive || !this.spine || this.isDead) {
            this.clearSlowEffect();
            return;
        }

        if (this.isSlowed()) {
            this.ensureSlowEffect();
            this.syncSlowEffectPosition();
            return;
        }

        this.slowPct = 0;
        this.slowUntilMs = 0;
        this.clearSlowEffect();
    }

    ensureSlowEffect() {
        if (this.slowEffectSpine?.active || !this.scene?.spineManager || !this.spine?.active) {
            return;
        }

        this.slowEffectSpine = this.scene.spineManager.createSpine(
            this.spine.x,
            this.spine.y,
            "effects-data",
            "all-atlas",
            null,
            true
        );
        this.slowEffectSpine.setScale(0.4);
        this.slowEffectSpine.setDepth((this.spine.depth ?? 0) + 1);
        this.slowEffectSpine.animationState.setAnimation(0, "normal_freeze", true);
    }

    syncSlowEffectPosition() {
        if (!this.slowEffectSpine?.active || !this.spine?.active) {
            return;
        }
        this.slowEffectSpine.setPosition(this.spine.x, this.spine.y);
        this.slowEffectSpine.setDepth((this.spine.depth ?? 0) + 1);
    }

    clearSlowEffect() {
        if (this.slowEffectSpine?.active) {
            this.slowEffectSpine.destroy();
        }
        this.slowEffectSpine = null;
    }

    /**
     * Increase enemy speed with easing animation
     * @param {Object} config - Configuration object with speedMultiplier and transitionDuration
     */
    increaseSpeed(config) {
        if (!this.isActive || this.isDead || !this.scene) {
            return;
        }

        // Store original speed if not already stored (so we can calculate target)
        if (this._originalSpeed === undefined) {
            this._originalSpeed = this.speed;
        }

        const targetSpeed = this._originalSpeed * config.speedMultiplier;

        // Use Phaser tween to ease the speed increase
        this.scene.tweens.add({
            targets: this,
            speed: targetSpeed,
            duration: config.transitionDuration,
            ease: "Sine.easeInOut",
        });
    }
}
