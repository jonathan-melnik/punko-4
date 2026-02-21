// -------------------------------------------------
// Sniper - Spine-only companion on the base next to Punko
// -------------------------------------------------

export class Sniper {
    constructor(scene, x, y) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.4;

        this.spineObject = this.scene.spineManager.createSpineObject(
            this._x,
            this._y,
            "sniper-data",
            "all-atlas",
            "idle",
            true
        );
        this.spineObject.setScale(this.scale);
        this.spineObject.setDepth(12);
    }

    destroy() {
        if (this.spineObject) {
            this.spineObject.destroy();
            this.spineObject = null;
        }
    }
}
