// -------------------------------------------------
// ProjectileMovement - Base class for projectile movement strategies
// Expects projectile to have: startX, startY, targetEnemy, x, y, sprite (setPosition, setRotation)
// -------------------------------------------------

export class ProjectileMovement {
    constructor(projectile) {
        this.projectile = projectile;
    }

    /**
     * Optional setup called once after projectile is created (e.g. to compute trajectory).
     * Override in subclasses that need it.
     */
    setup() {}

    /**
     * Advance movement for this frame. Subclasses must set projectile.x, projectile.y,
     * and optionally projectile.sprite.setRotation(). May call projectile.syncSpritePosition().
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        throw new Error("Subclass must implement update(delta)");
    }

    /**
     * Whether this movement is complete (e.g. reached end of path).
     * @returns {boolean}
     */
    isComplete() {
        return false;
    }
}
