import browserUtils from "../../utils/browser-utils.js";

class Button {
    constructor(scene, config) {
        this.scene = scene;
        this.image = this.scene.imageManager.addImageWithConfig({
            assetKey: "yellow-button",
            origin: { x: 0.5, y: 0.5 },
            isUI: config.isUI || false,
        });
        this.textObject = this.scene.textManager.addText({
            text: config.text || "",
            fontSize: 50,
            fill: "#ffffff",
            align: "center",
            origin: { x: 0.5, y: 0.6 },
            strokeColor: "#000000",
            strokeThickness: 10,
            scale: 0.5,
            isUI: config.isUI || false,
        });

        this._alpha = 1;
        this._visible = true;
        this._isPulsing = false;

        this.opensStoreLink = false;
        this.onClick = null;

        this.image.setInteractive({ useHandCursor: true });

        this.image.on("pointerdown", () => {
            if (this.opensStoreLink) {
                if (this.scene) {
                    this.scene.ignoreNextTapFromUI = true;
                }
                browserUtils.openStoreLink();
            } else if (this.onClick) {
                this.onClick();
            }
        });
    }

    setIsUI(isUI) {
        // this.image.isUI = isUI;
        // this.textObject.isUI = isUI;
    }

    setFontSize(fontSize) {
        this.textObject.setFontSize(fontSize);
    }

    setDepth(depth) {
        this.image.setDepth(depth);
        this.textObject.setDepth(depth);
    }

    setPosition(x, y) {
        this.image.setPosition(x, y);
        this.textObject.setPosition(x, y);
    }

    setScale(scale) {
        this.image.setScale(scale);
        this.textObject.setScale(scale);
    }

    get pulse() {
        return this._isPulsing;
    }

    set pulse(value) {
        this._isPulsing = value;
        if (value) {
            const targetScale = this.image.scaleX * 1.1;
            this.pulseTween = this.scene.tweens.add({
                targets: this.image,
                scale: targetScale,
                duration: 800,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut",
                onUpdate: tween => {
                    this.textObject.setScale(tween.targets[0].scaleX);
                },
            });
        } else {
            this.scene.tweens.killTweensOf(this.image);
        }
    }

    get alpha() {
        return this._alpha;
    }

    set alpha(value) {
        this._alpha = value;
        this.image.setAlpha(value);
        this.textObject.setAlpha(value);
    }

    get visible() {
        return this._visible;
    }

    set visible(value) {
        this._visible = value;
        this.image.setVisible(value);
        this.textObject.setVisible(value);
    }

    destroy() {
        this.scene.tweens.killTweensOf(this.image);
        this.image.destroy();
        this.textObject.destroy();
    }
}

export default Button;
