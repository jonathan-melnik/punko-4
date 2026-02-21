// -------------------------------------------------
// BaseZombie - Base class for all zombie enemies with common walking behavior
// -------------------------------------------------

import { Enemy } from "./Enemy.js";
import { gameConfig } from "../../../config/game-config.js";
import { versionsConfig } from "../../../config/game-config.js";
import { screenUtils } from "../../../utils/screen-utils.js";

export class BaseZombie extends Enemy {
    constructor(scene, x, y, depth = 0) {
        super(scene, x, y);
        // Speed in design-space pixels per second
        this.speed = versionsConfig.values?.enemies?.speed || 20; // Slow walk speed
        this.canWalk = true;
        this.isAttacking = false;
        // Track previous animation state for stun recovery
        this.preStunAnimation = null;
        this.preStunCanWalk = true;
        this.preStunIsAttacking = false;
        this.spriteDepth = depth;
    }

    /**
     * Get the default animation name for this zombie
     * Must be implemented by subclasses
     * @returns {string} Default animation name
     */
    getDefaultAnimation() {
        throw new Error("getDefaultAnimation() must be implemented by subclass");
    }

    /**
     * Get the skeleton key for this zombie
     * Must be implemented by subclasses
     * @returns {string} Skeleton key
     */
    getSkeletonKey() {
        throw new Error("getSkeletonKey() must be implemented by subclass");
    }

    /**
     * Get the atlas key for this zombie
     * Must be implemented by subclasses
     * @returns {string} Atlas key
     */
    getAtlasKey() {
        throw new Error("getAtlasKey() must be implemented by subclass");
    }

    /**
     * Create the zombie sprite using Spine animation
     */
    create() {
        // this.x, this.y are in design coordinates
        // Create Spine object for zombie using abstract methods
        this.sprite = this.scene.spineManager.createSpineObject(
            this.x,
            this.y,
            this.getSkeletonKey(),
            this.getAtlasKey(),
            this.getDefaultAnimation(),
            true // Loop animation
        );

        this.sprite.setScale(0.45);

        // Set depth so zombies appear above background but below UI
        this.sprite.setDepth(this.spriteDepth);
    }

    /**
     * Play a specific animation on this zombie
     * @param {string} animationName - Name of the animation to play
     * @param {boolean} loop - Whether to loop the animation (default: false)
     */
    playAnimation(animationName, loop = false) {
        if (!this.isActive) {
            return;
        }
        if (this.sprite && this.sprite.animationState) {
            this.sprite.animationState.setAnimation(0, animationName, loop);
        }
        this.applyFlip(this.isFlipped);
    }

    /**
     * Apply stun effect to the zombie
     * Overrides parent to handle animation and state
     */
    applyStun() {
        if (!this.isActive || !this.sprite) {
            return;
        }

        // Save current state if not already stunned
        if (!this.isStunned) {
            this.preStunAnimation = this.isAttacking ? "attack" : "walk";
            this.preStunCanWalk = this.canWalk;
            this.preStunIsAttacking = this.isAttacking;
        }

        // Call parent to set stun state and timer
        super.applyStun();

        // Prevent movement and attacking while stunned
        this.canWalk = false;
        this.isAttacking = false;

        // Play stun animation (looping)
        this.playAnimation("stun", true);
    }

    /**
     * True when playing any death animation — cannot move, attack, or be affected by tower-block.
     */
    isDying() {
        return this.deathCause != null;
    }

    /**
     * Start a death animation: mark dead, stop movement, play animation, destroy on complete.
     * @param {string} cause - 'normal' | 'electricity' | 'fire'
     * @param {string} animationName - Spine animation name (e.g. 'die_electric', 'die_fire', 'die_normal')
     */
    startDeathAnimation(cause, animationName) {
        if (!this.isActive || !this.sprite || this.isDying()) {
            return;
        }

        this.beginDeath(cause);
        this.canWalk = false;
        this.isAttacking = false;
        this.blockingTower = null;
        this._deathAnimationName = animationName;

        if (this.sprite.animationState) {
            const trackEntry = this.sprite.animationState.setAnimation(0, animationName, false);
            if (trackEntry) {
                trackEntry.listener = {
                    complete: () => {
                        if (this.isActive) {
                            this.destroy();
                        }
                    },
                };
            }
        }
    }

    /**
     * Instantly kill the enemy with electricity, play die_electric animation, and destroy after animation completes
     */
    dieFromElectricity() {
        this.startDeathAnimation("electricity", "die_electric");
    }

    /**
     * Instantly kill the enemy with fire, play die_fire animation, and destroy after animation completes
     */
    dieFromFire() {
        this.startDeathAnimation("fire", "die_fire");
    }

    /**
     * Update the zombie position each frame
     * Moves from top to bottom
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        if (!this.isActive || !this.sprite) {
            return;
        }

        if (this.isDying()) {
            if (this.sprite && this.sprite.animationState && this._deathAnimationName) {
                const currentTrack = this.sprite.animationState.getCurrent(0);
                if (
                    currentTrack &&
                    currentTrack.animation &&
                    currentTrack.animation.name === this._deathAnimationName &&
                    currentTrack.trackTime >= currentTrack.animationEnd
                ) {
                    this.destroy();
                }
            }
            return;
        }

        // Handle stun state
        if (this.isStunned) {
            // Decrement stun timer
            this.stunTimer -= delta;

            // Prevent movement and attacking while stunned
            this.canWalk = false;
            this.isAttacking = false;

            // Check if stun has expired
            if (this.stunTimer <= 0) {
                this.isStunned = false;
                this.stunTimer = 0;

                // Restore previous state
                this.canWalk = this.preStunCanWalk;
                this.isAttacking = this.preStunIsAttacking;

                // Restore previous animation
                if (this.preStunAnimation) {
                    const shouldLoop = this.preStunAnimation === "attack" || this.preStunAnimation === "walk";
                    this.playAnimation(this.preStunAnimation, shouldLoop);
                } else {
                    // Fallback to walk animation
                    this.playAnimation("walk", true);
                }
            }
        }

        // Only check attack line and move if not stunned
        if (!this.isStunned) {
            // Check if enemy has reached the attack line (only when not blocked by a tower)
            if (!this.blockingTower && !this.isAttacking) {
                const designPos = this.getDesignPosition();
                if (designPos.y >= gameConfig.enemyAttackLineY) {
                    // Stop movement and start attacking the player
                    this.canWalk = false;
                    this.isAttacking = true;
                    this.playAnimation("attack", true);
                }
            }

            // Move only when not blocked by a tower
            if (this.canWalk && !this.isStopped() && !this.blockingTower) {
                // Convert delta from milliseconds to seconds
                const deltaSeconds = delta / 1000;
                const moveDistance = this.speed * deltaSeconds;

                if (gameConfig.enemiesMoveTowardBaseCenter) {
                    const baseCenterX = screenUtils.getDesignCenterX();
                    const baseCenterY = screenUtils.getDesignCenterY() + gameConfig.baseCenterYOffset;
                    const dx = baseCenterX - this.x;
                    const dy = baseCenterY - this.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist > 0) {
                        const step = Math.min(moveDistance, dist);
                        this.x += (dx / dist) * step;
                        this.y += (dy / dist) * step;
                        // Face movement direction: left when moving left (dx < 0), right when moving right
                        this.isFlipped = dx > 0;
                        this.applyFlip(this.isFlipped);
                    } else {
                        this.y += moveDistance;
                    }
                } else {
                    this.y += moveDistance;
                }
                this.syncSpritePosition();
            }
        }

        // Check if zombie has moved off the bottom of the screen
        // Use scene camera height plus a buffer
        const viewportHeight = this.scene.cameras.main.height;
        if (this.y > viewportHeight + 100) {
            // Zombie is off screen, mark for removal
            this.destroy();
        }
    }

    /**
     * Get the current position in design space
     * @returns {{x: number, y: number}} Position in design space
     */
    getDesignPosition() {
        return this.getPosition();
    }
}
