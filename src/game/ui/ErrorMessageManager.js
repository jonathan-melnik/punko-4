// -------------------------------------------------
// Error Message Manager - Shows error toasts with message-back and text
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { eventBus, events } from "../events/eventBus.js";

/** Error types and their display text */
export const ErrorTypes = {
    CANT_BUILD_HERE: "cant_build_here",
    INSUFFICIENT_MANA: "insufficient_mana",
    ON_COOLDOWN: "on_cooldown",
};

const ERROR_MESSAGES = {
    [ErrorTypes.CANT_BUILD_HERE]: "You can't build here".toUpperCase(),
    [ErrorTypes.INSUFFICIENT_MANA]: "Insufficient mana".toUpperCase(),
    [ErrorTypes.ON_COOLDOWN]: "On cooldown".toUpperCase(),
};

const DEPTH = 200;
const MOVE_UP_DURATION_MS = 1000;
const FADE_START_MS = 800;
const Y_OFFSET_MULTIPLIER = 0.013;

export class ErrorMessageManager {
    constructor(scene) {
        this.scene = scene;
        this.backgroundImage = null;
        this.textObject = null;
        this.posYMultiplier = 0.4;
        /** When showing, elapsed ms since show(); used for move-up and fade animation */
        this.animElapsedMs = 0;
        /** True while the message is visible and animating */
        this.isShowing = false;
    }

    create() {
        const result = this.scene.assets.findAtlasFrame("message-back.png");
        if (!result) {
            console.warn("ErrorMessageManager: message-back.png frame not found in any atlas");
            return;
        }

        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignHeight() * this.posYMultiplier;

        this.backgroundImage = this.scene.add.image(centerX, centerY, result.atlasKey, result.frameName);
        this.backgroundImage.setOrigin(0.5, 0.5);
        this.backgroundImage.setDepth(DEPTH);
        this.backgroundImage.setVisible(false);
        this.backgroundImage.setAlpha(0.35);
        this.backgroundImage.setTint(0x000000);
        this.backgroundImage.setScale(0.7);
        this.backgroundImage.isUI = true;

        this.textObject = this.scene.textManager.addText({
            text: "",
            x: screenUtils.getDesignCenterX(),
            y: screenUtils.getDesignHeight() * this.posYMultiplier,
            fontSize: 40,
            fill: "#ffffff",
            align: "center",
            origin: { x: 0.5, y: 0.5 },
            depth: DEPTH + 1,
            isUI: true,
            visible: false,
            strokeColor: "#000000",
            strokeThickness: 10,
            scale: 0.5,
        });

        eventBus.emit(events.gameObject.created, this.backgroundImage, true);
    }

    /**
     * Show an error message by type
     * @param {string} errorType - One of ErrorTypes (CANT_BUILD_HERE, INSUFFICIENT_MANA, ON_COOLDOWN)
     */
    show(errorType) {
        const message = ERROR_MESSAGES[errorType];
        if (!message) {
            console.warn("ErrorMessageManager: unknown error type", errorType);
            return;
        }

        this.animElapsedMs = 0;
        this.isShowing = true;

        if (this.backgroundImage) {
            this.backgroundImage.setVisible(true);
            this.backgroundImage.setAlpha(0.25);
        }

        if (this.textObject) {
            this.textObject.setText(message);
            this.textObject.setVisible(true);
            this.textObject.setAlpha(1);
        }
    }

    showCantBuildHere() {
        this.show(ErrorTypes.CANT_BUILD_HERE);
    }

    showInsufficientMana() {
        this.show(ErrorTypes.INSUFFICIENT_MANA);
    }

    showOnCooldown() {
        this.show(ErrorTypes.ON_COOLDOWN);
    }

    hide() {
        this.isShowing = false;
        if (this.backgroundImage) {
            this.backgroundImage.setVisible(false);
        }
        if (this.textObject) {
            this.textObject.setVisible(false);
        }
    }

    /**
     * Drive move-up and fade animation. Call from scene update.
     * @param {number} delta - ms since last frame
     */
    update(delta) {
        if (!this.isShowing || !this.backgroundImage?.visible) {
            return;
        }

        this.animElapsedMs += delta;
        const t = this.animElapsedMs;

        const centerX = screenUtils.getDesignCenterX();
        const baseY = screenUtils.getDesignHeight() * this.posYMultiplier;
        const offsetUp = screenUtils.getDesignHeight() * Y_OFFSET_MULTIPLIER;

        // Move up over 1 second
        const moveT = Math.min(1, t / MOVE_UP_DURATION_MS);
        const y = baseY - offsetUp * moveT;

        // Both background and text now share design-space coordinates
        this.backgroundImage.setPosition(centerX, y);
        if (this.textObject) {
            this.textObject.setPosition(centerX, y);
        }

        // Fade out from 0.8s over 1 second
        const fadeStart = FADE_START_MS;
        const fadeEnd = MOVE_UP_DURATION_MS;
        if (t >= fadeEnd) {
            this.backgroundImage.setAlpha(0);
            if (this.textObject) this.textObject.setAlpha(0);
            this.hide();
            return;
        }
        if (t >= fadeStart) {
            const fadeT = (t - fadeStart) / (fadeEnd - fadeStart);
            this.backgroundImage.setAlpha(0.25 * (1 - fadeT));
            if (this.textObject) this.textObject.setAlpha(1 - fadeT);
        }
    }
}
