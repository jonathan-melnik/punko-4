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

const TEXT_OFFSET = 30;

export class BallsCounter {
    constructor(scene, depth = 14) {
        this.scene = scene;
        this.depth = depth;
        this.containerImage = null;
        this.countText = null;
        this.lastCount = null;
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
    }
}
