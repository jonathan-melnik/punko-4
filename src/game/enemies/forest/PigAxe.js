// -------------------------------------------------
// PigAxe - Forest hat enemy with transform behavior
// -------------------------------------------------

import { HatEnemy } from "../base/HatEnemy.js";

export class PigAxe extends HatEnemy {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.hasTransformed = false; // Track if transformation has occurred
        this.currentSkin = "normal"; // Start with normal skin
    }

    getSkeletonKey() {
        return "pigaxe-creep-data";
    }

    getAtlasKey() {
        return "pigaxe-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "pigaxe-creep-white-atlas";
    }

    getHatSkinName() {
        return "Hat";
    }

    getHatSlotNames() {
        // These will need to be updated based on actual slot names in the PigAxe skeleton
        // For now, using placeholder names - should be updated when asset is available
        return [
            "PigAxe Creep-axePigAxeCreep",
            "PigAxe Creep-axePigAxeCreep2"
        ];
    }

    create() {
        const scale = 0.45;

        this.sprite = this.scene.spineManager.createSpineObject(this.x, this.y, this.getSkeletonKey(), this.getAtlasKey(), this.getDefaultAnimation(), true);
        this.sprite.setScale(scale);
        this.sprite.setDepth(0);
        this.sprite.setVisible(true);

        this.whiteSprite = this.scene.spineManager.createSpineObject(
            this.x,
            this.y,
            this.getSkeletonKey(),
            this.getWhiteAtlasKey(),
            this.getDefaultAnimation(),
            true
        );
        this.whiteSprite.setScale(scale);
        this.whiteSprite.setDepth(0);
        this.whiteSprite.setVisible(false);

        if (Math.random() < 0.5) {
            this.applyFlip(true);
        }

        // Start with "normal" skin instead of hat
        this.applySkin("normal");
    }

    /**
     * Apply a skin to the PigAxe
     * @param {string} skinName - The skin name to apply ("normal" or "werebear")
     */
    applySkin(skinName) {
        const sprites = [this.sprite, this.whiteSprite].filter(s => s && s.skeleton);

        if (sprites.length === 0) {
            return;
        }

        sprites.forEach(sprite => {
            try {
                const skeleton = sprite.skeleton;
                const skeletonData = skeleton.data;

                const targetSkin = skeletonData.findSkin(skinName);

                if (!targetSkin) {
                    console.warn(`Skin "${skinName}" not found in skeleton data`);
                    return;
                }

                // Apply the skin directly
                skeleton.setSkin(targetSkin);
                skeleton.setSlotsToSetupPose();
            } catch (error) {
                console.warn(`Failed to apply skin "${skinName}":`, error);
            }
        });

        this.currentSkin = skinName;
    }

    // Override onHit to use transform_skin animation instead of hat_fall
    onHit(damage) {
        if (!this.isActive || !this.sprite) {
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

        if (!this.isActive || !this.sprite || !this.whiteSprite) {
            return actualDamage;
        }

        if (this.isDying()) {
            return actualDamage;
        }

        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        this.sprite.setVisible(false);
        this.whiteSprite.setVisible(true);

        this.hitFlashTimer = this.scene.time.delayedCall(300, () => {
            if (this.isActive && this.sprite && this.whiteSprite) {
                this.sprite.setVisible(true);
                this.whiteSprite.setVisible(false);
            }
            this.hitFlashTimer = null;
        });

        // If already transformed, don't trigger transform again
        if (this.hasTransformed || this.isDying()) {
            return actualDamage;
        }

        this.hitCount++;

        // After 2 hits, trigger transform animation
        if (this.hitCount >= 2 && !this.hasTransformed) {
            this.hasTransformed = true;

            if (this.sprite && this.sprite.animationState) {
                const currentTrack = this.sprite.animationState.getCurrent(0);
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

            // Play transform_skin animation instead of hat_fall
            if (this.sprite && this.sprite.animationState) {
                const trackEntry = this.sprite.animationState.setAnimation(0, "transform_skin", false);

                if (trackEntry) {
                    trackEntry.listener = {
                        complete: () => {
                            if (this.isActive && !this.isDying()) {
                                // Change skin from "normal" to "werebear" when animation completes
                                this.applySkin("werebear");

                                // Restore previous state
                                this.canWalk = this.preHatFallCanWalk;
                                this.isAttacking = this.preHatFallIsAttacking;

                                if (this.preHatFallAnimation) {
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

            if (this.whiteSprite && this.whiteSprite.animationState) {
                this.whiteSprite.animationState.setAnimation(0, "transform_skin", false);
            }
        }

        return actualDamage;
    }
}

