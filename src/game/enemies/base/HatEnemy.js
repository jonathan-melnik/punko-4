// -------------------------------------------------
// HatEnemy - Base class for enemies with hat/helmet mechanics (buckethead zombies, pig axe, etc.)
// -------------------------------------------------

import { BaseZombieMinion } from "./BaseZombieMinion.js";

export class HatEnemy extends BaseZombieMinion {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.hasHat = false;
        this.equipHatOnSpawn = true;
        this.xpValue = 25;
        this.health = 2500;
        this.damagePerHit = 2;

        this.hitCount = 0;
        this.hasPlayedHatFall = false;
        this.preHatFallAnimation = null;
        this.preHatFallCanWalk = true;
        this.preHatFallIsAttacking = false;
        this.isFlipped = false;
        this.hitFlashTimer = null;
    }

    /**
     * Get the skeleton key for this hat enemy
     * Must be implemented by subclass
     * @returns {string} Skeleton key
     */
    getSkeletonKey() {
        throw new Error("getSkeletonKey() must be implemented by subclass");
    }

    /**
     * Get the atlas key for this hat enemy
     * Must be implemented by subclass
     * @returns {string} Atlas key
     */
    getAtlasKey() {
        throw new Error("getAtlasKey() must be implemented by subclass");
    }

    /**
     * Get the hat skin name for this enemy
     * Must be implemented by subclass
     * @returns {string} Hat skin name (e.g., "Hat")
     */
    getHatSkinName() {
        throw new Error("getHatSkinName() must be implemented by subclass");
    }

    /**
     * Get the hat slot names for this enemy
     * Must be implemented by subclass
     * @returns {Array<string>} Array of slot names to remove when hat falls
     */
    getHatSlotNames() {
        throw new Error("getHatSlotNames() must be implemented by subclass");
    }

    /**
     * Get the animation to play when the hat falls off
     * Can be overridden by subclasses if they have a different animation
     * @returns {string} Animation name (default: "hat_fall")
     */
    getHatFallAnimation() {
        return "hat_fall";
    }

    getDefaultAnimation() {
        return "walk";
    }

    create() {
        const scale = 0.45;

        this.spine = this.scene.spineManager.createSpine(
            this.x,
            this.y,
            this.getSkeletonKey(),
            this.getAtlasKey(),
            this.getDefaultAnimation(),
            true
        );
        this.spine.setScale(scale);
        this.spine.setDepth(0);
        this.spine.setVisible(true);

        if (this.equipHatOnSpawn) {
            this.equipHat();
        } else {
            this.spine.skeleton.setSkinByName("color");
        }

        this.applyFlip(this.isFlipped);
    }

    setWhiteSkin() {
        if (this.hasHat) {
            this.spine.skeleton.setSkinByName("HatWhite");
        } else {
            this.spine.skeleton.setSkinByName("white");
        }
    }

    setColorSkin() {
        if (this.hasHat) {
            this.spine.skeleton.setSkinByName("Hat");
        } else {
            this.spine.skeleton.setSkinByName("color");
        }
    }

    // Equips the hat by setting the Hat skin on the single sprite
    equipHat() {
        if (!this.spine || !this.spine.skeleton) {
            return;
        }
        this.spine.skeleton.setSkinByName(this.getHatSkinName());
        this.spine.skeleton.setSlotsToSetupPose();
        this.hasHat = true;
    }

    removeHat() {
        if (!this.spine || !this.spine.skeleton) {
            return;
        }
        this.spine.skeleton.setSkinByName("color");
        this.spine.skeleton.setSlotsToSetupPose();
        this.hasHat = false;
    }

    isHatEquipped() {
        return this.hasHat;
    }

    getGravestoneAnimationName() {
        return "spawn_front";
    }

    // Tracks hits to trigger hat fall animation after 2 hits
    onHit(damage) {
        if (!this.isActive || !this.spine) {
            return 0;
        }

        if (this.isDying()) {
            return 0;
        }

        const actualDamage = Math.min(damage, this.health);
        const wouldDie = this.health - actualDamage <= 0;

        if (wouldDie) {
            this.health = 0;
            this.dieNormally();
            return actualDamage;
        }

        this.health -= actualDamage;

        this.showDamageEffects(damage, actualDamage);

        if (!this.isActive || !this.spine) {
            return actualDamage;
        }

        if (this.isDying()) {
            return actualDamage;
        }

        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        this.setWhiteSkin();
        this.hitFlashTimer = this.scene.time.delayedCall(300, () => {
            if (this.isActive && this.spine) {
                this.setColorSkin();
            }
            this.hitFlashTimer = null;
        });

        if (this.hasPlayedHatFall || this.isDying()) {
            return actualDamage;
        }

        this.hitCount++;

        if (this.hitCount >= 2 && !this.hasPlayedHatFall) {
            this.hasPlayedHatFall = true;

            if (this.spine && this.spine.animationState) {
                const currentTrack = this.spine.animationState.getCurrent(0);
                if (currentTrack && currentTrack.animation) {
                    this.preHatFallAnimation = currentTrack.animation.name;
                } else {
                    this.preHatFallAnimation = this.isAttacking ? "attack" : "walk";
                }
            } else {
                this.preHatFallAnimation = this.isAttacking ? "attack" : "walk";
            }

            this.preHatFallCanWalk = this.canWalk;
            this.preHatFallIsAttacking = this.isAttacking;

            this.canWalk = false;
            this.isAttacking = false;

            // The hat is part of the hat_fall animation, so we don't remove it yet
            const hatFallAnim = this.getHatFallAnimation();
            if (this.spine && this.spine.animationState) {
                const trackEntry = this.spine.animationState.setAnimation(0, hatFallAnim, false);

                if (trackEntry) {
                    trackEntry.listener = {
                        complete: () => {
                            if (this.isActive && !this.isDying()) {
                                this.canWalk = this.preHatFallCanWalk;
                                this.isAttacking = this.preHatFallIsAttacking;

                                // Remove hat skin after animation completes
                                this.removeHat();
                                if (this.preHatFallAnimation) {
                                    if (this.preHatFallAnimation === "spawn_front") {
                                        this.preHatFallAnimation = "walk";
                                        this.canWalk = true;
                                    }
                                    const shouldLoop = this.preHatFallAnimation === "attack" || this.preHatFallAnimation === "walk";
                                    this.playAnimation(this.preHatFallAnimation, shouldLoop);
                                } else {
                                    this.playAnimation("walk", true);
                                }
                            }
                        },
                    };
                }
            }
        }

        return actualDamage;
    }

    dieNormally() {
        if (!this.isActive || !this.spine || this.isDying()) {
            return;
        }

        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.setVisible(true);
            this.spine.skeleton.setSkinByName(this.hasHat ? "Hat" : "color");
        }

        this.beginDeath("normal");
        this.canWalk = false;
        this.isAttacking = false;
        this.blockingTower = null;
        this._deathAnimationName = "die_normal";

        if (this.spine && this.spine.animationState) {
            const trackEntry = this.spine.animationState.setAnimation(0, "die_normal", false);
            this.applyFlip(this.isFlipped);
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

    dieFromElectricity() {
        if (!this.isActive || !this.spine || this.isDying()) {
            return;
        }

        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.setVisible(true);
            this.spine.skeleton.setSkinByName(this.hasHat ? "Hat" : "color");
        }

        super.dieFromElectricity();
    }

    dieFromFire() {
        if (!this.isActive || !this.spine || this.isDying()) {
            return;
        }

        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.setVisible(true);
            this.spine.skeleton.setSkinByName(this.hasHat ? "Hat" : "color");
        }

        super.dieFromFire();
    }

    update(delta) {
        if (!this.isActive || !this.spine) {
            return;
        }

        if (this.isDying()) {
            if (this.spine && this.spine.animationState && this._deathAnimationName) {
                const currentTrack = this.spine.animationState.getCurrent(0);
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

        super.update(delta);
    }

    destroy() {
        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }

        this.isActive = false;
    }
}
