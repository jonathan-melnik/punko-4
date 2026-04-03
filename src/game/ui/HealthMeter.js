// -------------------------------------------------
// HealthMeter - Health meter with red fill bar
// -------------------------------------------------

export class HealthMeter {
    constructor(scene, x, y, depth = 10) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.depth = depth;
        this.currentFill = 0;
        this.targetFill = 0;
        this.fillTween = null;

        this.fillBarImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "white-pixel",
            x: this.x - 59,
            y: this.y,
            origin: { x: 0, y: 0.5 },
            depth: this.depth,
            tint: 0x00ff00,
        });

        // this.emptyBarImage = this.scene.imageManager.addImageWithConfig({
        //     assetKey: "health-meter-empty-bar",
        //     x: this.x,
        //     y: this.y,
        //     origin: { x: 0.5, y: 0.5 },
        //     depth: this.depth,
        //     scale: 0.6,
        // });

        // this.heartImage = this.scene.imageManager.addImageWithConfig({
        //     assetKey: "health-meter-heart",
        //     x: this.x - 65,
        //     y: this.y - 2,
        //     origin: { x: 0.5, y: 0.5 },
        //     depth: this.depth,
        //     scale: 0.58,
        // });
    }

    create() { }

    setFill(percentage, animate = true) {
        const clampedPercentage = Math.max(0, Math.min(1, percentage));
        this.targetFill = clampedPercentage;

        if (!this.fillBarImage) {
            return;
        }

        // Stop any existing tween
        if (this.fillTween) {
            this.fillTween.stop();
        }

        if (animate) {
            // Animate from current fill to target fill
            this.fillTween = this.scene.tweens.add({
                targets: this,
                currentFill: clampedPercentage,
                duration: 400, // 400ms animation
                ease: "Power2.easeOut",
                onUpdate: () => {
                    this.updateFillBar(this.currentFill);
                },
                onComplete: () => {
                    this.currentFill = clampedPercentage;
                    this.fillTween = null;
                },
            });
        } else {
            // Set immediately
            this.currentFill = clampedPercentage;
            this.updateFillBar(clampedPercentage);
        }
    }

    updateFillBar(percentage) {
        this.fillBarImage.setDisplaySize(percentage * 122, 14);
    }

    show() {
        this.fillBarImage.setVisible(true);
        this.emptyBarImage.setVisible(true);
        this.heartImage.setVisible(true);
    }

    hide() {
        this.fillBarImage.setVisible(false);
        this.emptyBarImage.setVisible(false);
        this.heartImage.setVisible(false);
    }

    destroy() {
        this.scene.imageManager.destroyImage(this.fillBarImage);
        this.scene.imageManager.destroyImage(this.emptyBarImage);
        this.scene.imageManager.destroyImage(this.heartImage);
    }
}
