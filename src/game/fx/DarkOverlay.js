import ImageObject from "../../objects/ImageObject.js";
import { screenUtils } from "../../utils/screen-utils.js";

class DarkOverlay extends ImageObject {
    constructor(scene, config = {}) {
        super(scene, DarkOverlay.getConfig(config));

        this.layout = () => {
            const viewportDesignWidth = screenUtils.getViewportRightInDesign() - screenUtils.getViewportLeftInDesign();
            const viewportDesignHeight = screenUtils.getViewportBottomInDesign() - screenUtils.getViewportTopInDesign();
            this.setDisplaySize(viewportDesignWidth, viewportDesignHeight);
        };

        // Block all input behind the overlay (no handler = events are consumed, nothing behind receives them)
        this.setInteractive();
    }

    static getConfig(config = {}) {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();
        return {
            ...config,
            assetKey: "black-pixel",
            x: centerX,
            y: centerY,
            origin: { x: 0.5, y: 0.5 },
        };
    }
}

export default DarkOverlay;
