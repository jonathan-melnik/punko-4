// -------------------------------------------------
// KillsMeter - Kills meter with text display
// -------------------------------------------------

export class KillsMeter {
    constructor(scene, x, y, baseDepth = 10) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.baseDepth = baseDepth;
        this.killsMeter = null;
        this.killsMeterText = null;
        this.killsCount = 0;
    }

    create() {
        this.killsMeter = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/kills-meter",
            x: this.x,
            y: this.y,
            origin: { x: 0.5, y: 0.5 },
            depth: this.baseDepth,
            scale: 0.312,
            isUI: true,
        });

        this.killsMeterText = this.scene.textManager.addText({
            text: "0",
            x: this.x + 12,
            y: this.y - 1,
            fontSize: "18px",
            fill: "#ffffff",
            fontFamily: "'Lilita One', Arial, sans-serif",
            align: "center",
            origin: { x: 0.5, y: 0.5 },
            depth: this.baseDepth,
            isUI: true,
        });
    }

    /**
     * Set the kills count
     * @param {number} count - The kills count
     */
    setKills(count) {
        this.killsCount = count;
        if (this.killsMeterText) {
            this.killsMeterText.setText(String(this.killsCount));
        }
    }

    /**
     * Increment the kills count
     */
    incrementKills() {
        this.setKills(this.killsCount + 1);
    }
}
