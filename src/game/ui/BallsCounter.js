import { gameConfig } from "../../config/game-config.js";
import { screenUtils } from "../../utils/screen-utils.js";

const DEFAULT_TEXT_STYLE = {
    fill: "#ffffff",
    fontFamily: "'Lilita One', Arial, sans-serif",
    align: "left",
    strokeThickness: 15,
    scale: 0.5,
    fontSize: 100,
};
const GAIN_TEXT_STYLE = {
    ...DEFAULT_TEXT_STYLE,
    fill: "#9bf9ff",
    strokeThickness: 12,
    fontSize: 90,
};

const TEXT_OFFSET = 30;
const GAIN_TEXT_OFFSET_X = 78;
const GAIN_TEXT_OFFSET_Y = -8;

export class BallsCounter {
    constructor(scene, depth = 14) {
        this.scene = scene;
        this.depth = depth;
        this.containerImage = null;
        this.countText = null;
        this.lastCount = null;
        this.gainText = null;
        this.gainTween = null;
    }

    create() {
        const position = this.getPosition();
        this.containerImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "balls-container-ui-3",
            x: position.x,
            y: position.y,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 1,
            scale: 0.85,
            isUI: true,
        });

        this.countText = this.scene.textManager.addText({
            text: "0",
            x: position.x + TEXT_OFFSET,
            y: position.y,
            depth: this.depth + 1.2,
            isUI: true,
            ...DEFAULT_TEXT_STYLE,
        });

        this.gainText = this.scene.textManager.addText({
            text: "",
            x: position.x + GAIN_TEXT_OFFSET_X,
            y: position.y + GAIN_TEXT_OFFSET_Y,
            depth: this.depth + 1.25,
            isUI: true,
            ...GAIN_TEXT_STYLE,
        });
        this.gainText?.setVisible?.(false);
    }

    getPosition() {
        return {
            x: screenUtils.getDesignCenterX() - 70,
            y: screenUtils.getDesignHeight() - 110 + gameConfig.baseAreaOffsetY,
        };
    }

    layout() {
        const position = this.getPosition();
        this.containerImage?.setPosition?.(position.x, position.y);
        this.countText?.setPosition?.(position.x + TEXT_OFFSET, position.y);
        this.gainText?.setPosition?.(position.x + GAIN_TEXT_OFFSET_X, position.y + GAIN_TEXT_OFFSET_Y);
    }

    setCount(count) {
        const normalizedCount = Number(count);
        if (!Number.isFinite(normalizedCount)) {
            this.setVisible(false);
            return;
        }
        const displayCount = Math.max(0, Math.floor(normalizedCount));
        this.setVisible(true);
        if (displayCount === this.lastCount) {
            return;
        }
        this.lastCount = displayCount;
        this.countText?.setText?.(String(displayCount));
    }

    setVisible(visible) {
        this.containerImage?.setVisible?.(visible);
        this.countText?.setVisible?.(visible);
        if (!visible) {
            this.gainText?.setVisible?.(false);
        }
    }

    showGain(amount) {
        const normalizedAmount = Math.max(0, Math.floor(Number(amount) || 0));
        if (normalizedAmount <= 0 || !this.gainText) {
            return;
        }
        const position = this.getPosition();
        const startY = position.y + GAIN_TEXT_OFFSET_Y;
        this.gainTween?.remove?.();
        this.gainTween = null;
        this.gainText.setText(`+${normalizedAmount}`);
        this.gainText.setAlpha?.(1);
        this.gainText.setScale?.(0.42);
        this.gainText.setPosition?.(position.x + GAIN_TEXT_OFFSET_X, startY);
        this.gainText.setVisible?.(true);
        this.gainTween = this.scene.tweens.add({
            targets: this.gainText,
            alpha: { from: 1, to: 0 },
            y: startY - 26,
            scale: { from: 0.42, to: 0.5 },
            duration: 750,
            ease: "Cubic.easeOut",
            onComplete: () => {
                this.gainTween = null;
                this.gainText?.setVisible?.(false);
            },
        });
    }
}
