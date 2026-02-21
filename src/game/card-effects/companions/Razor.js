// -------------------------------------------------
// Razor - Spine-only companion on the base next to Punko
// -------------------------------------------------

export class Razor {
    constructor(scene, x, y) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.4;

        this.spineObject = this.scene.spineManager.createSpineObject(
            this._x,
            this._y,
            "razor-data",
            "all-atlas",
            "idle",
            true
        );
        console.log("Razor spineObject", this.spineObject);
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
