// -------------------------------------------------
// Fireball - A fireball that travels in a straight line and kills nearby enemies
// -------------------------------------------------

import { WorldObject } from "../../WorldObject.js";

export class Fireball extends WorldObject {
    constructor(scene, startX, startY, targetX, targetY) {
        super(scene, startX, startY);
        this.startX = startX; // Starting position in screen coordinates
        this.startY = startY;
        this.targetX = targetX; // Target position in screen coordinates
        this.targetY = targetY;
        // Speed in design-space pixels per second
        // Since fireballs use design-space coordinates, we don't need to scale the speed
        this.speed = 400;
        this.isActive = true;

        // Straight-line trajectory properties
        this.progress = 0; // Progress along the line (0 to 1)
        this.totalDistance = 0; // Total distance to target
        this.directionX = 0; // Normalized X direction
        this.directionY = 0; // Normalized Y direction

        // Damage radius for killing enemies (in design-space pixels)
        // Since distances are calculated in design space, radius should also be in design space
        this.damageRadius = 80;

        // Track enemies that have already been hit to avoid double-hitting
        this.hitEnemies = new Set();

        // Create spine object at starting position
        this.sprite = this.scene.spineManager.createSpineObject(
            this.startX,
            this.startY,
            "fireball-data",
            "fireball-atlas",
            "idle",
            true // Loop animation
        );
        this.sprite.setDepth(11); // Above zombies but below UI
        this.sprite.setScale(0.5);

        // Set default skin as base
        if (this.sprite.skeleton) {
            this.sprite.skeleton.setSkinByName("Normal");
            this.sprite.skeleton.setSlotsToSetupPose();
        }

        // Calculate direction and distance
        const dx = this.targetX - this.startX;
        const dy = this.targetY - this.startY;
        this.totalDistance = Math.sqrt(dx * dx + dy * dy);

        if (this.totalDistance > 0) {
            // Normalize direction vector
            this.directionX = dx / this.totalDistance;
            this.directionY = dy / this.totalDistance;

            // Set rotation to point toward target
            const rotation = Math.atan2(dy, dx) + Math.PI / 2;
            this.sprite.setRotation(rotation);
        }
    }

    /**
     * Set the skin of the fireball spine animation
     * Combines the "default" skin with the provided additional skin (Mega, Mini, or Normal)
     * @param {string} skinName - Name of the additional skin to apply ("Mega", "Mini", or "Normal")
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

            // Access Spine runtime (should be available globally when Phaser Spine plugin is loaded)
            const SpineRuntime = window.spine || (typeof spine !== "undefined" ? spine : null);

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
                console.warn("Spine runtime not available, falling back to direct skin setting");
                skeleton.setSkinByName(skinName);
                skeleton.setSlotsToSetupPose();
            }
        } catch (error) {
            console.error("Error setting fireball skin:", error);
        }
    }

    /**
     * Check for enemies near the fireball and kill them
     */
    checkEnemyCollisions() {
        if (!this.scene.enemyManager) {
            return;
        }

        const enemies = this.scene.enemyManager.getEnemies();

        enemies.forEach(enemy => {
            if (!enemy || !enemy.isActive || !enemy.sprite || this.hitEnemies.has(enemy)) {
                return;
            }

            // Calculate distance from fireball to enemy
            const dx = enemy.sprite.x - this.x;
            const dy = enemy.sprite.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            // If enemy is within damage radius, kill it
            if (distance <= this.damageRadius) {
                this.hitEnemies.add(enemy);
                // Kill the enemy with fire - use dieFromFire() if available, otherwise use onHit()
                if (typeof enemy.dieFromFire === "function") {
                    enemy.dieFromFire();
                } else {
                    // Fallback for enemies that don't support fire death
                    enemy.onHit(enemy.health);
                }
            }
        });
    }

    /**
     * Check if fireball is currently visible on screen
     * @returns {boolean} True if fireball is on screen
     */
    isOnScreen() {
        if (!this.isActive || !this.sprite) {
            return false;
        }

        const viewportWidth = this.scene.cameras.main.width;
        const viewportHeight = this.scene.cameras.main.height;

        // Check if fireball is within viewport bounds (with small margin)
        return this.x >= -50 && this.x <= viewportWidth + 50 && this.y >= -50 && this.y <= viewportHeight + 50;
    }

    /**
     * Update fireball position - moves in straight line toward target, then continues beyond
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        if (!this.isActive || !this.sprite) {
            return;
        }

        // Convert delta from milliseconds to seconds
        const deltaSeconds = delta / 1000;

        // Calculate movement distance for this frame
        const moveDistance = this.speed * deltaSeconds;

        // Update position - continue moving in the same direction even after reaching target
        if (this.totalDistance > 0) {
            const progressIncrement = moveDistance / this.totalDistance;
            this.progress += progressIncrement;

            // Calculate new position using linear interpolation
            // After progress >= 1, continue moving in the same direction
            if (this.progress >= 1) {
                // Continue moving beyond the target in the same direction
                const extraDistance = (this.progress - 1) * this.totalDistance;
                this.x = this.startX + this.directionX * this.totalDistance + this.directionX * extraDistance;
                this.y = this.startY + this.directionY * this.totalDistance + this.directionY * extraDistance;
            } else {
                // Normal movement toward target
                this.x = this.startX + this.directionX * this.totalDistance * this.progress;
                this.y = this.startY + this.directionY * this.totalDistance * this.progress;
            }

            // Update sprite position from logical position
            this.syncSpritePosition();

            // Check for enemy collisions
            this.checkEnemyCollisions();
        }

        // Check if off-screen and destroy immediately
        if (!this.isOnScreen()) {
            this.destroy();
            return;
        }
    }

    /**
     * Destroy the fireball
     */
    destroy() {
        if (this.sprite) {
            this.sprite.destroy();
            this.sprite = null;
        }
        this.isActive = false;
        this.hitEnemies.clear();
    }

    /**
     * Check if fireball should be removed
     * @returns {boolean} True if should be removed
     */
    shouldRemove() {
        return !this.isActive;
    }
}
