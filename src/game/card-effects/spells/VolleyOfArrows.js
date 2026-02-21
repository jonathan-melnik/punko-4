// -------------------------------------------------
// VolleyOfArrows - A volley of arrows that appears at a position and damages nearby enemies
// -------------------------------------------------


const ANIMATION_OFFSET_Y = 500; // the bigger the scale, the bigger this value should be
// 0.55 -> 500
// x -> x * 500 / 0.55
export class VolleyOfArrows {
    constructor(scene, x, y, skinName = "mega") {
        this.scene = scene;
        this.sprite = null;
        this.isActive = true;
        this.skinName = skinName; // Store skin name: "mega" (with explosives) or "normal" (mega size without explosives)

        // Lifetime tracking
        this.lifetime = 0; // Total time alive in milliseconds
        this.maxLifetime = 3000; // 3 seconds

        // Damage system
        // Damage radius in design-space pixels
        // Since distances are calculated in design space, radius should also be in design space
        this.damageRadius = 125;
        this.hitEnemies = new Set(); // Track enemies that have been hit to prevent multiple hits

        // Debug graphics for impact area
        this.debugCircle = null;

        this.scale = 0.75;
        this.animationOffsetY = (this.scale * 500) / 0.55;
        this.x = x; // Position in screen coordinates
        this.y = y + this.animationOffsetY;
    }

    /**
     * Create the volley of arrows sprite with Spine animation
     */
    create() {
        // Create Spine object at position
        this.sprite = this.scene.spineManager.createSpineObject(
            this.x,
            this.y,
            "volley-of-arrows-data",
            "volley-of-arrows-atlas",
            "active",
            false // Don't loop animation
        );
        this.sprite.setDepth(11); // Above zombies but below UI
        this.sprite.setScale(this.scale); // Adjust scale as needed

        // Set skin to combine "default" + skinName
        // "mega" = mega size with explosives, "normal" = mega size without explosives
        if (this.sprite.skeleton) {
            this.setSkin(this.skinName);
        }

        // Create debug circle to visualize impact area
        // this.createDebugCircle();

        setTimeout(() => {
            this.checkEnemyDamage();
        }, 900);
    }

    /**
     * Set the skin of the volley of arrows spine animation
     * Combines the "default" skin with the provided additional skin (normal)
     * @param {string} skinName - Name of the additional skin to apply ("normal")
     */
    setSkin(skinName) {
        if (!this.sprite || !this.sprite.skeleton) {
            return;
        }

        try {
            const skeleton = this.sprite.skeleton;
            const skeletonData = skeleton.data;

            // Find the skins we need
            const defaultSkin = skeletonData.findSkin("default");
            const additionalSkin = skeletonData.findSkin(skinName);

            if (!additionalSkin) {
                console.warn(`Skin "${skinName}" not found in skeleton data`);
                return;
            }

            // Try to access Spine runtime through multiple methods
            let SpineRuntime = null;

            // Method 1: Try through Phaser plugin system
            if (this.scene && this.scene.plugins && this.scene.plugins.get) {
                const spinePlugin = this.scene.plugins.get("spine.SpinePlugin");
                if (spinePlugin && spinePlugin.spine) {
                    SpineRuntime = spinePlugin.spine;
                }
            }

            // Method 2: Try through skeleton's constructor (the skeleton might have a reference to the runtime)
            if (!SpineRuntime && skeleton.constructor && skeleton.constructor.Skin) {
                SpineRuntime = skeleton.constructor;
            }

            // Method 3: Try through global spine object
            if (!SpineRuntime && typeof spine !== "undefined" && spine) {
                SpineRuntime = spine;
            }

            // Method 4: Try through window.spine
            if (!SpineRuntime && window.spine) {
                SpineRuntime = window.spine;
            }

            if (SpineRuntime && SpineRuntime.Skin) {
                // Create a new skin that combines default and the additional skin
                const combinedSkin = new SpineRuntime.Skin("combined");
                if (defaultSkin) {
                    combinedSkin.addSkin(defaultSkin);
                }
                combinedSkin.addSkin(additionalSkin);

                // Apply the combined skin
                skeleton.setSkin(combinedSkin);
                skeleton.setSlotsToSetupPose();
            } else {
                // Fallback: if Spine runtime is not available, just set the skin directly
                // This works fine for most cases where the skin doesn't need to be combined
                skeleton.setSkinByName(skinName);
                skeleton.setSlotsToSetupPose();
            }
        } catch (error) {
            console.error("Error setting volley of arrows skin:", error);
            // Final fallback: try simple skin application
            try {
                if (this.sprite && this.sprite.skeleton) {
                    this.sprite.skeleton.setSkinByName(skinName);
                    this.sprite.skeleton.setSlotsToSetupPose();
                }
            } catch (fallbackError) {
                console.error("Fallback skin application also failed:", fallbackError);
            }
        }
    }
    /**
     * Create a debug circle to visualize the impact area
     */
    createDebugCircle() {
        // Impact center is at (this.x, this.y - this.animationOffsetY) based on damage calculation
        const impactX = this.x;
        const impactY = this.y - this.animationOffsetY;

        // Create a graphics object for the debug circle
        this.debugCircle = this.scene.shapeManager.addShape({
            depth: 0.9,
        });
        this.debugCircle.lineStyle(2, 0xff0000, 0.8); // Red outline, semi-transparent
        this.debugCircle.strokeCircle(impactX, impactY, this.damageRadius);

        // Also draw a small dot at the center
        this.debugCircle.fillStyle(0xff0000, 0.8);
        this.debugCircle.fillCircle(impactX, impactY, 3);
    }

    /**
     * Check for enemies near the volley of arrows and damage them
     */
    checkEnemyDamage() {
        if (!this.scene.enemyManager) {
            return;
        }

        const enemies = this.scene.enemyManager.getEnemies();

        enemies.forEach(enemy => {
            if (!enemy || !enemy.isActive || !enemy.sprite) {
                return;
            }

            // Skip if this enemy has already been hit
            if (this.hitEnemies.has(enemy)) {
                return;
            }

            // Calculate distance from volley of arrows to enemy
            const dx = enemy.sprite.x - this.x;
            const dy = enemy.sprite.y - this.y + this.animationOffsetY; // this is the offset of the animation
            const distance = Math.sqrt(dx * dx + dy * dy);

            // If enemy is within damage radius, damage it
            if (distance <= this.damageRadius) {
                // Mark enemy as hit
                this.hitEnemies.add(enemy);

                // Damage the enemy by dealing massive damage
                if (enemy.onHit) {
                    enemy.onHit(enemy.health);
                }
            }
        });
    }

    /**
     * Update volley of arrows - handles lifetime and checks for enemies to damage
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        if (!this.isActive || !this.sprite) {
            return;
        }

        // Update lifetime
        this.lifetime += delta;

        // Destroy after 3 seconds
        if (this.lifetime >= this.maxLifetime) {
            this.destroy();
        }
    }

    /**
     * Destroy the volley of arrows
     */
    destroy() {
        if (this.sprite) {
            this.sprite.destroy();
            this.sprite = null;
        }
        if (this.debugCircle) {
            this.debugCircle.destroy();
            this.debugCircle = null;
        }
        this.isActive = false;
    }

    /**
     * Check if volley of arrows should be removed
     * @returns {boolean} True if should be removed
     */
    shouldRemove() {
        return !this.isActive;
    }
}
