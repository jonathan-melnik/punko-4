// -------------------------------------------------
// Thunder - A thunderbolt that appears at a position and damages nearby enemies
// -------------------------------------------------

const ANIMATION_OFFSET_Y = -650; // the bigger the scale, the bigger this value should be

export class LightningBolt {
    constructor(scene, x, y) {
        this.scene = scene;
        this.x = x; // Position in screen coordinates
        this.y = y + ANIMATION_OFFSET_Y;
        this.sprite = null;
        this.isActive = true;

        // Lifetime tracking
        this.lifetime = 0; // Total time alive in milliseconds
        this.maxLifetime = 3000; // 3 seconds

        // Damage system
        this.damageRadius = 150; // 100 radius
        this.hitEnemies = new Set(); // Track enemies that have been hit to prevent multiple kills
    }

    /**
     * Create the lightning bolt sprite with Spine animation
     */
    create() {
        // Create Spine object at position
        this.sprite = this.scene.spineManager.createSpineObject(this.x, this.y, "lightning-bolt-data", "lightning-bolt-atlas", "idle");
        this.sprite.setDepth(1); // Above zombies but below UI
        this.sprite.setScale(0.5); // Adjust scale as needed

        // Set Mega skin
        if (this.sprite.skeleton) {
            this.sprite.skeleton.setSkinByName("Mega");
            this.sprite.skeleton.setSlotsToSetupPose();
        }

        setTimeout(() => {
            this.checkEnemyDamage();
        }, 100);
    }

    /**
     * Check for enemies near the thunder and instantly kill them on first contact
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

            // Skip if enemy is already dead
            if (enemy.isDead || enemy.isDying()) {
                return;
            }

            // Skip if this enemy has already been hit
            if (this.hitEnemies.has(enemy)) {
                return;
            }

            // Calculate distance from thunder to enemy
            const dx = enemy.sprite.x - this.x;
            const dy = enemy.sprite.y - this.y + ANIMATION_OFFSET_Y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            // If enemy is within damage radius, instantly kill it
            if (distance <= this.damageRadius) {
                // Mark enemy as hit
                this.hitEnemies.add(enemy);

                // Instantly kill the enemy with electricity
                if (enemy.dieFromElectricity) {
                    enemy.dieFromElectricity();
                }
            }
        });
    }

    /**
     * Update thunder - handles lifetime and checks for enemies to kill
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
     * Destroy the thunder
     */
    destroy() {
        if (this.sprite) {
            this.sprite.destroy();
            this.sprite = null;
        }
        this.isActive = false;
    }

    /**
     * Check if thunder should be removed
     * @returns {boolean} True if should be removed
     */
    shouldRemove() {
        return !this.isActive;
    }
}
