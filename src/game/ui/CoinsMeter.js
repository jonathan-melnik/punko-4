// -------------------------------------------------
// CoinsMeter - Coins meter with text display
// -------------------------------------------------

export class CoinsMeter {
    constructor(scene, x, y, baseDepth = 10) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.baseDepth = baseDepth;
        this.coinsMeter = null;
        this.coinsMeterText = null;
        this.coinsCount = 0;
    }

    create() {
        this.coinsMeter = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/coins-meter",
            x: this.x,
            y: this.y,
            origin: { x: 0.5, y: 0.5 },
            depth: this.baseDepth,
            scale: 0.312,
            isUI: true,
        });

        this.coinsMeterText = this.scene.textManager.addText({
            text: "0",
            x: this.x + 7,
            y: this.y,
            fontSize: "18px",
            fill: "#ffffff",
            fontFamily: "'Lilita One', Arial, sans-serif",
            align: "center",
            origin: { x: 0.5, y: 0.5 },
            depth: 100,
            isUI: true,
        });
    }

    /**
     * Set the coins count
     * @param {number} count - The coins count
     */
    setCoins(count) {
        this.coinsCount = count;
        if (this.coinsMeterText) {
            this.coinsMeterText.setText(String(this.coinsCount));
        }
    }

    /**
     * Increment the coins count
     */
    incrementCoins() {
        this.setCoins(this.coinsCount + 1);
    }
}
