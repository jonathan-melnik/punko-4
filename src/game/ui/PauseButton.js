// -------------------------------------------------
// PauseButton - Pause button UI element (upper right, dev only)
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { eventBus, events } from "../events/eventBus.js";

const MARGIN = 24;

export class PauseButton {
    constructor(scene, baseDepth = 10) {
        this.scene = scene;
        this.baseDepth = baseDepth;
        this.pauseButton = null;
        this.gamePaused = false;
    }

    create() {
        const right = screenUtils.getViewportRightInDesign();
        const top = screenUtils.getViewportTopInDesign();
        this.pauseButton = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/pause-button",
            x: right - MARGIN,
            y: top + MARGIN,
            origin: { x: 1, y: 0 },
            depth: 100000,
            scale: 0.7,
            isUI: true,
        });
        if (!this.pauseButton) return;

        this.pauseButton.setInteractive({ useHandCursor: true });
        this.pauseButton.on("pointerdown", () => {
            if (this.scene) {
                this.scene.ignoreNextTapFromUI = true;
            }
            this.gamePaused = !this.gamePaused;
            eventBus.emit(this.gamePaused ? events.game.gamePaused : events.game.gameUnpaused);
        });
    }

    layout() {
        if (!this.pauseButton) return;
        const right = screenUtils.getViewportRightInDesign();
        const top = screenUtils.getViewportTopInDesign();
        this.pauseButton.setPosition(right - MARGIN, top + MARGIN);
    }
}
