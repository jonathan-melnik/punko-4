// -------------------------------------------------
// BossEnemy - Base class for boss enemies with special death mechanics (thunder-only death)
// -------------------------------------------------

import { BaseZombie } from "./BaseZombie.js";
import * as spine from "@esotericsoftware/spine-core";
import { versionsConfig } from "../../../config/game-config.js";
import { EnemyIds } from "../../../config/enums.js";

export class BossEnemy extends BaseZombie {
    constructor(scene, x, y, applySkinOnSpawn = true) {
        super(scene, x, y, 1);
        this.id = EnemyIds.boss;
        this.health = 100000;
        this.hasSkinApplied = false; // Track if skin is applied
        this.applySkinOnSpawn = applySkinOnSpawn; // Whether to apply skin when created
        this.xpValue = 100; // XP value for boss
        this.damagePerHit = 100;
        this.whiteSpine = null;
        this.hitFlashTimer = null;
        this.lastColorSpriteShownAt = 0; // Time when color sprite was last shown (for 100ms min between white flashes)
        this.speed = versionsConfig.values?.boss?.speed || 23;
    }

    /**
     * Get the skeleton key for this boss
     * Must be implemented by subclass
     * @returns {string} Skeleton key
     */
    getSkeletonKey() {
        throw new Error("getSkeletonKey() must be implemented by subclass");
    }

    /**
     * Get the atlas key for this boss
     * Must be implemented by subclass
     * @returns {string} Atlas key
     */
    getAtlasKey() {
        throw new Error("getAtlasKey() must be implemented by subclass");
    }

    /**
     * Get the white atlas key for this boss
     * Must be implemented by subclass
     * @returns {string} White atlas key
     */
    getWhiteAtlasKey() {
        throw new Error("getWhiteAtlasKey() must be implemented by subclass");
    }

    /**
     * Get the skin name to apply on spawn (e.g., "graveyard")
     * Must be implemented by subclass
     * @returns {string|null} Skin name or null if no skin should be applied
     */
    getSkinName() {
        throw new Error("getSkinName() must be implemented by subclass");
    }

    /**
     * Get the default animation name for this boss
     * @returns {string} Default animation name
     */
    getDefaultAnimation() {
        return "walk";
    }

    /**
     * Create the boss sprite and optionally apply the skin
     */
    create() {
        const scale = 0.45;

        // Create main sprite
        this.spine = this.scene.spineManager.createSpine(
            this.x,
            this.y,
            this.getSkeletonKey(),
            this.getAtlasKey(),
            this.getDefaultAnimation(),
            true
        );
        this.spine.setScale(scale);
        this.spine.setDepth(this.spriteDepth);
        this.spine.setVisible(true);

        // Create white sprite for hit flash
        this.whiteSpine = this.scene.spineManager.createSpine(
            this.x,
            this.y,
            this.getSkeletonKey(),
            this.getWhiteAtlasKey(),
            this.getDefaultAnimation(),
            true
        );
        this.whiteSpine.setScale(scale);
        this.whiteSpine.setDepth(this.spriteDepth);
        this.whiteSpine.setVisible(false);

        // Sync white sprite with main sprite initially
        if (this.spine && this.whiteSpine) {
            this.whiteSpine.x = this.spine.x;
            this.whiteSpine.y = this.spine.y;
            this.whiteSpine.setScale(this.spine.scaleX, this.spine.scaleY);
            this.whiteSpine.setDepth(this.spine.depth);
        }

        // Apply skin if requested
        if (this.applySkinOnSpawn) {
            const skinName = this.getSkinName();
            if (skinName) {
                this.applySkin(skinName);
            }
        }
    }

    /**
     * Apply a skin on top of the default skin
     * This uses Spine's skin system to show themed attachments
     */
    applySkin(skinName) {
        const sprites = [this.spine, this.whiteSpine].filter(s => s && s.skeleton);

        if (sprites.length === 0) {
            return;
        }

        sprites.forEach(sprite => {
            try {
                const skeleton = sprite.skeleton;
                const skeletonData = skeleton.data;

                // Find the skins we need
                const defaultSkin = skeletonData.findSkin("default");
                const themeSkin = skeletonData.findSkin(skinName);

                if (!themeSkin) {
                    console.warn(`Skin "${skinName}" not found in skeleton data`);
                    return;
                }

                // Access Spine runtime (should be available globally when Phaser Spine plugin is loaded)
                // Try to access it through window or as a global
                const SpineRuntime = window.spine || (typeof spine !== "undefined" ? spine : null);

                if (SpineRuntime && SpineRuntime.Skin) {
                    // Create a new skin that combines default and theme
                    // This ensures all body parts are visible with theme applied
                    const combinedSkin = new SpineRuntime.Skin("combined");
                    if (defaultSkin) {
                        combinedSkin.addSkin(defaultSkin);
                    }
                    combinedSkin.addSkin(themeSkin);

                    // Apply the combined skin
                    skeleton.setSkin(combinedSkin);
                    skeleton.setSlotsToSetupPose();
                } else {
                    // Fallback: Apply theme skin directly (may override some default attachments)
                    skeleton.setSkinByName(skinName);
                    skeleton.setSlotsToSetupPose();
                }
            } catch (error) {
                console.warn(`Failed to apply skin "${skinName}":`, error);
                // Final fallback: try simple skin application
                try {
                    sprite.skeleton.setSkinByName(skinName);
                } catch (fallbackError) {
                    console.warn("Fallback skin application also failed:", fallbackError);
                }
            }
        });

        this.hasSkinApplied = true;
    }

    /**
     * Remove the skin by applying only the default skin
     */
    removeSkin() {
        const sprites = [this.spine, this.whiteSpine].filter(s => s && s.skeleton);

        if (sprites.length === 0) {
            return;
        }

        sprites.forEach(sprite => {
            try {
                // Apply the default skin which doesn't include theme
                sprite.skeleton.setSkinByName("default");
                sprite.skeleton.setSlotsToSetupPose();
            } catch (error) {
                console.warn("Failed to remove skin:", error);
            }
        });

        this.hasSkinApplied = false;
    }

    /**
     * Check if the skin is currently applied
     * @returns {boolean} True if skin is applied
     */
    hasSkinApplied() {
        return this.hasSkinApplied;
    }

    /**
     * Override onHit to allow damage but prevent death from non-thunder sources
     * The boss can only be killed by thunder/lightning (dieFromElectricity)
     * @param {number} damage - Amount of damage to deal
     * @returns {number} Actual damage dealt
     */
    onHit(damage) {
        if (!this.isActive || !this.spine) {
            return 0;
        }

        if (this.isDying()) {
            return 0;
        }

        // Calculate actual damage
        const actualDamage = Math.min(damage, this.health);

        // Reduce health, but clamp to minimum of 1 to prevent death
        // This allows the boss to take damage but not die from non-thunder sources
        this.health = Math.max(1, this.health - actualDamage);

        // Show damage effects
        this.showDamageEffects(damage, actualDamage);

        // Show white sprite flash on hit (only if color sprite was visible for at least 100ms)
        if (!this.isActive || !this.spine || !this.whiteSpine) {
            return actualDamage;
        }

        const minMsBetweenWhiteFlash = 100;
        if (this.scene.time.now - this.lastColorSpriteShownAt < minMsBetweenWhiteFlash) {
            return actualDamage;
        }

        // Already flashing white; don't cancel the pending restore or we'll stay white under rapid hits
        if (this.hitFlashTimer) {
            return actualDamage;
        }

        // Sync white sprite with main sprite before showing it
        this.whiteSpine.x = this.spine.x;
        this.whiteSpine.y = this.spine.y;
        this.whiteSpine.setScale(this.spine.scaleX, this.spine.scaleY);
        this.whiteSpine.setDepth(this.spine.depth);

        // Sync animation state
        if (this.spine.animationState && this.whiteSpine.animationState) {
            const currentTrack = this.spine.animationState.getCurrent(0);
            if (currentTrack && currentTrack.animation) {
                this.whiteSpine.animationState.setAnimation(0, currentTrack.animation.name, currentTrack.loop);
                // Also sync the track time to match the current animation frame
                const whiteTrack = this.whiteSpine.animationState.getCurrent(0);
                if (whiteTrack) {
                    whiteTrack.trackTime = currentTrack.trackTime;
                }
            }
        }

        this.spine.setVisible(false);
        this.whiteSpine.setVisible(true);

        this.hitFlashTimer = this.scene.time.delayedCall(300, () => {
            if (this.isActive && this.spine && this.whiteSpine) {
                this.spine.setVisible(true);
                this.whiteSpine.setVisible(false);
                this.lastColorSpriteShownAt = this.scene.time.now;
            }
            this.hitFlashTimer = null;
        });

        // Don't call destroy() - boss can only die from thunder
        // Return the actual damage dealt (which may be less than requested if health was clamped)
        return actualDamage;
    }

    /**
     * Override dieFromFire to deal damage instead of instant death
     * The boss can only be killed by thunder/lightning (dieFromElectricity)
     */
    dieFromFire() {
        if (!this.isActive || !this.spine || this.isDying()) {
            return;
        }

        // Don't allow fire to kill the boss - treat it as regular damage instead
        // Use a large damage value to represent fire damage, but clamp health to 1
        const fireDamage = Math.min(10000, this.health - 1);

        if (fireDamage > 0) {
            // Reduce health but keep it at minimum of 1
            this.health = Math.max(1, this.health - fireDamage);

            // Show damage effects
            this.showDamageEffects(fireDamage, fireDamage);
        }

        // Show white sprite flash on hit by fireball (only if color sprite was visible for at least 100ms)
        if (!this.isActive || !this.spine || !this.whiteSpine) {
            return;
        }

        const minMsBetweenWhiteFlash = 100;
        if (this.scene.time.now - this.lastColorSpriteShownAt < minMsBetweenWhiteFlash) {
            return;
        }

        // Already flashing white; don't cancel the pending restore or we'll stay white under rapid hits
        if (this.hitFlashTimer) {
            return;
        }

        // Sync white sprite with main sprite before showing it
        this.whiteSpine.x = this.spine.x;
        this.whiteSpine.y = this.spine.y;
        this.whiteSpine.setScale(this.spine.scaleX, this.spine.scaleY);
        this.whiteSpine.setDepth(this.spine.depth);

        // Sync animation state
        if (this.spine.animationState && this.whiteSpine.animationState) {
            const currentTrack = this.spine.animationState.getCurrent(0);
            if (currentTrack && currentTrack.animation) {
                this.whiteSpine.animationState.setAnimation(0, currentTrack.animation.name, currentTrack.loop);
                // Also sync the track time to match the current animation frame
                const whiteTrack = this.whiteSpine.animationState.getCurrent(0);
                if (whiteTrack) {
                    whiteTrack.trackTime = currentTrack.trackTime;
                }
            }
        }

        this.spine.setVisible(false);
        this.whiteSpine.setVisible(true);

        this.hitFlashTimer = this.scene.time.delayedCall(200, () => {
            if (this.isActive && this.spine && this.whiteSpine) {
                this.spine.setVisible(true);
                this.whiteSpine.setVisible(false);
                this.lastColorSpriteShownAt = this.scene.time.now;
            }
            this.hitFlashTimer = null;
        });

        // Don't set death state or destroy - boss survives fire
    }

    /**
     * Override playAnimation to sync white sprite animations
     */
    playAnimation(animationName, loop = false) {
        if (!this.isActive) {
            return;
        }
        if (this.spine && this.spine.animationState) {
            this.spine.animationState.setAnimation(0, animationName, loop);
        }
        if (this.whiteSpine && this.whiteSpine.animationState) {
            this.whiteSpine.animationState.setAnimation(0, animationName, loop);
        }
    }

    /**
     * Override dieFromElectricity to handle white sprite
     */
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
        }
        if (this.whiteSpine) {
            this.whiteSpine.setVisible(false);
        }

        super.dieFromElectricity();

        if (this.whiteSpine && this.whiteSpine.animationState) {
            this.whiteSpine.animationState.setAnimation(0, "die_electric", false);
        }
    }

    /**
     * Override update to sync white sprite position and animation
     */
    update(delta) {
        super.update(delta);

        if (this.isActive && this.spine && this.whiteSpine) {
            this.whiteSpine.x = this.spine.x;
            this.whiteSpine.y = this.spine.y;
            this.whiteSpine.setScale(this.spine.scaleX, this.spine.scaleY);
            this.whiteSpine.setDepth(this.spine.depth);

            if (this.spine.animationState && this.whiteSpine.animationState) {
                const currentTrack = this.spine.animationState.getCurrent(0);
                if (currentTrack && currentTrack.animation) {
                    const whiteTrack = this.whiteSpine.animationState.getCurrent(0);
                    // Sync animation name if it differs
                    if (!whiteTrack || whiteTrack.animation.name !== currentTrack.animation.name) {
                        this.whiteSpine.animationState.setAnimation(0, currentTrack.animation.name, currentTrack.loop);
                    } else if (whiteTrack && this.whiteSpine.visible) {
                        // If white sprite is visible, sync track time to match main sprite
                        whiteTrack.trackTime = currentTrack.trackTime;
                    }
                }
            }
        }
    }

    /**
     * Override destroy to clean up white sprite
     */
    destroy() {
        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }

        if (this.whiteSpine) {
            this.whiteSpine.destroy();
            this.whiteSpine = null;
        }

        this.isActive = false;
    }
}
