// -------------------------------------------------
// Razor - Spine-only companion on the base next to Punko
// -------------------------------------------------

export class Razor {
    constructor(scene, x, y) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.1;

        this.spine = this.scene.spineManager.createSpine(
            this._x,
            this._y,
            "razor-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("bazooka");
    }

    destroy() {
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
    }
}
