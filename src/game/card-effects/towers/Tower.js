// -------------------------------------------------
// Tower - Tower defense structure with Archer on top
// -------------------------------------------------

export class Tower {
    constructor(scene, cardId) {
        this.scene = scene;
        this.cardId = cardId;
        this._x = 0;
        this._y = 0;
        this.towerImage = null;
        this.spineObject = null;
        this.isActive = true;
        this.spineOffsetY = 0;

        // Rectangle used for blocking walking enemies (subclasses can override)
        this.blockingArea = { width: 20, height: 20 };
        this.health = 300;
        this.maxHealth = 300;

        // Hit flicker: do not start a new flicker until the current one finishes
        this._hitFlickerActive = false;
        this._hitFlickerTimer = null;
        // Delayed destroy when health reaches 0 (1 second after onDead)
        this._destroyTimer = null;

        // Health bar (empty + full with crop)
        this.healthBarEmpty = null;
        this.healthBarFull = null;
        /** Timer to hide health bar after no hit for 10s; restarted on every takeDamage */
        this._healthBarHideTimer = null;
        /** True when health bar should be shown (damage >1% and within 10s of last hit) */
        this._healthBarShouldShow = false;

        // Create tower base image (imageManager handles conversion for UI elements)
        // Non-UI objects use design coordinates directly
        this.towerImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "map-elements/tower",
            x: this._x,
            y: this._y,
            origin: { x: 0.5, y: 0.5 },
            depth: 1,
            scale: 0.6,
        });

        // Health bar above tower: empty (background) + full (cropped by health)
        // Empty: centered at barX, barY
        // Full: origin left (0, 0.5) at left edge of bar, width controlled by setCrop
        const barX = this._x;
        const barY = this._y - Tower.HEALTH_BAR_OFFSET_Y;
        this.healthBarEmpty = this.scene.imageManager.addImageWithConfig({
            assetKey: "tower-health-empty.png",
            x: barX,
            y: barY,
            origin: { x: 0.5, y: 0.5 },
            depth: 1.5,
            scale: Tower.HEALTH_BAR_SCALE,
        });
        // Full bar: origin at left center so we can crop from the right
        this.healthBarFull = this.scene.imageManager.addImageWithConfig({
            assetKey: "tower-health-full.png",
            x: barX - Tower.HEALTH_BAR_WIDTH / 2,
            y: barY,
            origin: { x: 0, y: 0.5 },
            depth: 1.6,
            scale: Tower.HEALTH_BAR_SCALE,
        });
        // Health bar hidden until tower has taken >1% damage; hide again after 10s with no hit
        if (this.healthBarEmpty) this.healthBarEmpty.visible = false;
        if (this.healthBarFull) this.healthBarFull.visible = false;
        this.updateHealthBar();
    }

    /** Show health bar only when damage taken exceeds this fraction (0.01 = 1%) */
    static HEALTH_BAR_SHOW_DAMAGE_THRESHOLD = 0.01;
    /** Hide health bar after no hit for this many ms */
    static HEALTH_BAR_HIDE_AFTER_MS = 5000;
    /** Design-space pixels above tower center for health bar */
    static HEALTH_BAR_OFFSET_Y = -10;
    /** Scale of health bar images (85x36 source) */
    static HEALTH_BAR_SCALE = 0.3;
    /** Source width of full bar image */
    static HEALTH_BAR_SOURCE_WIDTH = 85;
    /** Source height of full bar image */
    static HEALTH_BAR_SOURCE_HEIGHT = 36;
    /** Full bar width in design space (source width × scale) */
    static HEALTH_BAR_WIDTH = 85 * 0.3;
    /** Full bar height in design space (source height × scale) */
    static HEALTH_BAR_HEIGHT = 36 * 0.3;

    /**
     * Set health bar images visibility (used for show-on-damage / hide-after-10s logic).
     * @param {boolean} visible
     */
    _setHealthBarVisible(visible) {
        this._healthBarShouldShow = visible;
        if (this.healthBarEmpty) this.healthBarEmpty.visible = visible;
        if (this.healthBarFull) this.healthBarFull.visible = visible;
    }

    /**
     * Update health bar position and crop to reflect current health and tower position.
     */
    updateHealthBar() {
        if (!this.healthBarEmpty || !this.healthBarFull) {
            return;
        }
        const barX = this._x;
        const barY = this._y - Tower.HEALTH_BAR_OFFSET_Y;
        this.healthBarEmpty.x = barX;
        this.healthBarEmpty.y = barY;
        // Full bar is left-anchored
        this.healthBarFull.x = barX - Tower.HEALTH_BAR_WIDTH / 2;
        this.healthBarFull.y = barY;
        // Crop the full bar based on health ratio (crop from source dimensions)
        const ratio = Math.max(0, this.health / this.maxHealth);
        const cropW = Math.round(ratio * Tower.HEALTH_BAR_SOURCE_WIDTH);
        this.healthBarFull.setCrop(0, 0, cropW, Tower.HEALTH_BAR_SOURCE_HEIGHT);
    }

    get x() {
        return this._x;
    }
    get y() {
        return this._y;
    }

    set x(x) {
        this._x = x;
        if (this.towerImage) {
            this.towerImage.x = this._x;
        }
        if (this.spineObject) {
            this.spineObject.x = this._x;
        }
        this.updateHealthBar();
    }
    set y(y) {
        this._y = y;
        if (this.towerImage) {
            this.towerImage.y = this._y;
        }
        if (this.spineObject) {
            this.spineObject.y = this._y + this.spineOffsetY;
        }
        this.updateHealthBar();
    }

    /**
     * Get current position of Tower
     * @returns {{x: number, y: number}} Position in screen coordinates
     */
    getPosition() {
        return { x: this._x, y: this._y };
    }

    /**
     * Get blocking area bounds in design coordinates (centered on tower position).
     * @returns {{ left: number, right: number, top: number, bottom: number }} Axis-aligned rectangle bounds
     */
    getBlockingAreaBounds() {
        if (!this.blockingArea) {
            return null;
        }
        const hw = this.blockingArea.width / 2;
        const hh = this.blockingArea.height / 2;
        return {
            left: this._x - hw,
            right: this._x + hw,
            top: this._y - hh,
            bottom: this._y + hh,
        };
    }

    /** Duration of the red tint flicker when the tower is hit (ms) */
    static HIT_FLICKER_DURATION_MS = 100;
    /** Sideways nudge in design-space pixels during hit flicker (right then left then center) */
    static HIT_FLICKER_NUDGE_PX = 4;

    /**
     * Play a brief red tint flicker and sideways tween (right → left → center) on the tower sprite. Does nothing if a flicker is already in progress.
     */
    playHitFlicker() {
        if (!this.isActive || this._hitFlickerActive) {
            return;
        }
        this._hitFlickerActive = true;
        const nudge = Tower.HIT_FLICKER_NUDGE_PX;
        const d1 = 33;
        const d2 = 34;
        const d3 = 33;

        if (this.towerImage) {
            this.towerImage.setTint(0xff0000);
        }

        const step2 = () => {
            const onStep2Complete = () => {
                step3();
            };
            if (this.towerImage) {
                this.scene.tweens.add({
                    targets: this.towerImage,
                    x: this._x - nudge,
                    duration: d2,
                    ease: "Linear",
                    onComplete: onStep2Complete,
                });
            }
            if (this.spineObject) {
                this.scene.tweens.add({
                    targets: this.spineObject,
                    x: this._x - nudge,
                    duration: d2,
                    ease: "Linear",
                    onComplete: this.towerImage ? undefined : onStep2Complete,
                });
            }
        };

        const step3 = () => {
            if (this.towerImage) {
                this.scene.tweens.add({
                    targets: this.towerImage,
                    x: this._x,
                    duration: d3,
                    ease: "Linear",
                });
            }
            if (this.spineObject) {
                this.scene.tweens.add({
                    targets: this.spineObject,
                    x: this._x,
                    duration: d3,
                    ease: "Linear",
                });
            }
        };

        // Step 1: move right
        if (this.towerImage) {
            this.scene.tweens.add({
                targets: this.towerImage,
                x: this._x + nudge,
                duration: d1,
                ease: "Linear",
                onComplete: step2,
            });
        }
        if (this.spineObject) {
            this.scene.tweens.add({
                targets: this.spineObject,
                x: this._x + nudge,
                duration: d1,
                ease: "Linear",
            });
        }

        this._hitFlickerTimer = this.scene.time.delayedCall(Tower.HIT_FLICKER_DURATION_MS, () => {
            this._hitFlickerTimer = null;
            this._hitFlickerActive = false;
            if (this.isActive && this.towerImage) {
                this.towerImage.clearTint();
                this.towerImage.x = this._x;
                this.towerImage.y = this._y;
            }
            if (this.isActive && this.spineObject) {
                this.spineObject.x = this._x;
                this.spineObject.y = this._y + this.spineOffsetY;
            }
        });
    }

    /** Delay before destroying the tower after health reaches 0 (ms) */
    static DEAD_DESTROY_DELAY_MS = 1000;

    /**
     * Called when the tower runs out of health. Subclasses override to play death animation etc.
     * Destroy is scheduled 1 second after this.
     */
    onDead() {}

    /**
     * Apply damage to the tower. When health reaches 0, calls onDead() and destroys after 1 second.
     * @param {number} amount - Damage amount
     * @returns {number} Actual damage applied
     */
    takeDamage(amount) {
        if (!this.isActive) {
            return 0;
        }
        const actualDamage = Math.min(amount, this.health);
        this.health -= actualDamage;
        this.updateHealthBar();
        this.playHitFlicker();
        // Restart "hide after 10s with no hit" timer on every hit
        if (actualDamage > 0) {
            if (this._healthBarHideTimer) {
                this.scene.time.removeEvent(this._healthBarHideTimer);
                this._healthBarHideTimer = null;
            }
            this._healthBarHideTimer = this.scene.time.delayedCall(Tower.HEALTH_BAR_HIDE_AFTER_MS, () => {
                this._healthBarHideTimer = null;
                this._setHealthBarVisible(false);
            });
            // Show bar only if total damage taken exceeds 1%
            const damageFraction = 1 - this.health / this.maxHealth;
            if (damageFraction >= Tower.HEALTH_BAR_SHOW_DAMAGE_THRESHOLD) {
                this._setHealthBarVisible(true);
            }
        }
        if (this.health <= 0) {
            this.isActive = false;
            // Remove red tint so the last second (death animation) is without tint
            if (this._hitFlickerTimer) {
                this.scene.time.removeEvent(this._hitFlickerTimer);
                this._hitFlickerTimer = null;
            }
            this._hitFlickerActive = false;
            if (this.towerImage) {
                this.towerImage.clearTint();
            }
            this.onDead();
            this._destroyTimer = this.scene.time.delayedCall(Tower.DEAD_DESTROY_DELAY_MS, () => {
                this._destroyTimer = null;
                this.destroy();
            });
        }
        return actualDamage;
    }

    setPosition(x, y) {
        this.x = x;
        this.y = y;
    }

    /**
     * Get the archer's position (slightly above tower base)
     * @returns {{x: number, y: number}} Position in screen coordinates
     */
    getSpineObjectPosition() {
        if (!this.spineObject) {
            return this.getPosition();
        }
        return {
            x: this.spineObject.x,
            y: this.spineObject.y,
        };
    }

    /**
     * Update shooting logic and arrows
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {}

    setAlpha(alpha) {
        // Make preview semi-transparent
        if (this.towerImage) {
            this.towerImage.alpha = alpha;
        }
        if (this.spineObject) {
            this.spineObject.setAlpha(alpha);
        }
    }

    setAsPreview() {
        this.isActive = false;
        this.setAlpha(0.5);
    }

    setVisible(visible) {
        if (this.towerImage) {
            this.towerImage.visible = visible;
        }
        if (this.spineObject) {
            this.spineObject.visible = visible;
        }
        // Health bar: show only when tower is visible and damage/no-hit logic says show
        const barVisible = visible && this._healthBarShouldShow;
        if (this.healthBarEmpty) this.healthBarEmpty.visible = barVisible;
        if (this.healthBarFull) this.healthBarFull.visible = barVisible;
    }

    /**
     * Destroy the tower and clean up
     */
    destroy() {
        if (this._destroyTimer) {
            this.scene.time.removeEvent(this._destroyTimer);
            this._destroyTimer = null;
        }
        if (this._healthBarHideTimer) {
            this.scene.time.removeEvent(this._healthBarHideTimer);
            this._healthBarHideTimer = null;
        }
        if (this._hitFlickerTimer) {
            this.scene.time.removeEvent(this._hitFlickerTimer);
            this._hitFlickerTimer = null;
        }
        this._hitFlickerActive = false;
        if (this.scene?.tweens) {
            if (this.towerImage) {
                this.scene.tweens.killTweensOf(this.towerImage);
            }
            if (this.spineObject) {
                this.scene.tweens.killTweensOf(this.spineObject);
            }
        }
        if (this.towerImage) {
            this.towerImage.destroy();
            this.towerImage = null;
        }
        if (this.spineObject) {
            this.spineObject.destroy();
            this.spineObject = null;
        }
        if (this.healthBarEmpty) {
            this.healthBarEmpty.destroy();
            this.healthBarEmpty = null;
        }
        if (this.healthBarFull) {
            this.healthBarFull.destroy();
            this.healthBarFull = null;
        }
        this.isActive = false;
        if (this.scene?.towersManager) {
            this.scene.towersManager.removeTower(this);
        }
    }
}
