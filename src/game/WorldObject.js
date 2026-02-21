// -------------------------------------------------
// WorldObject - Base class for all world entities with sprites
// Handles position syncing between logical position (this.x, this.y) and sprite position
// -------------------------------------------------

export class WorldObject {
    constructor(scene, x = 0, y = 0) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.sprite = null;
    }

    /**
     * Sync sprite position from logical position
     * Should be called after updating this.x or this.y
     */
    syncSpritePosition() {
        if (this.sprite) {
            this.sprite.setPosition(this.x, this.y);
        }
    }

    /**
     * Get the current logical position
     * @returns {{x: number, y: number}} Position in design coordinates
     */
    getPosition() {
        return {
            x: this.x,
            y: this.y,
        };
    }

    /**
     * Set the logical position and sync sprite
     * @param {number} x - X position
     * @param {number} y - Y position
     */
    setPosition(x, y) {
        this.x = x;
        this.y = y;
        this.syncSpritePosition();
    }
}
