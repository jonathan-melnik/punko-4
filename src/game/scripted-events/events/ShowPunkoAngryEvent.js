import { wait } from "../../../utils/time-utils.js";
import { versionsConfig } from "../../../config/game-config.js";
import { eventBus, events } from "../../../game/eventBus.js";

class ShowPunkoAngryEvent {
    constructor(scene, dontWait = false, dialogBubbleKey = "stop-them-dialog-bubble") {
        this.scene = scene;
        this.dontWait = dontWait;
        this.dialogBubbleKey = dialogBubbleKey;
        this.punkoImage = null;
        this.dialogBubble = null;
        this.dialogText = null;
    }

    async _runSequence() {
        const { screenUtils } = await import("../../../utils/screen-utils.js");

        const designHeight = screenUtils.getDesignHeight();
        const punkoX = 100;
        const initialYScreen = designHeight + 220;
        const targetYScreen = designHeight - 120 + (versionsConfig.showPunkoInBoostersMenu?.punkoAngry ? 40 : 0);
        this.punkoImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/punko-angry",
            x: punkoX,
            y: initialYScreen,
            depth: 100,
            scale: 0.56,
            alpha: 1,
            isUI: true,
        });

        this.dialogBubble = this.scene.imageManager.addImageWithConfig({
            assetKey: `ui/${this.dialogBubbleKey}`,
            x: punkoX + 120,
            y: targetYScreen - 70,
            depth: 101,
            scale: 0.8,
            alpha: 0,
            isUI: true,
        });

        // Slide in punko-angry from bottom (500ms duration)
        const slideInPromise = new Promise(resolve => {
            this.scene.tweens.add({
                targets: this.punkoImage,
                y: targetYScreen,
                duration: 400,
                ease: "Quad.easeOut",
                onComplete: () => {
                    resolve();
                },
            });

            this.scene.tweens.add({
                targets: [this.dialogBubble],
                alpha: 1,
                duration: 100,
                ease: "Quad.easeOut",
                delay: 300,
            });
        });
        await slideInPromise;

        // Wait before hiding: either until a card is selected (boosters flow) or 1.5 seconds
        const waitForCard = versionsConfig.hidePunkoWhenCardIsSelected?.punkoAngry && versionsConfig.showPunkoInBoostersMenu?.punkoAngry;
        if (waitForCard) {
            await new Promise(resolve => {
                const handler = () => {
                    eventBus.removeListener(events.boostersMenu.cardSelected, handler);
                    resolve();
                };
                eventBus.on(events.boostersMenu.cardSelected, handler);
            });
        } else {
            await wait(this.scene, 1500);
        }

        // Slide out punko-angry to bottom (300ms)
        // Convert design coordinates to screen coordinates for the tween
        const slideOutPromise = new Promise(resolve => {
            this.scene.tweens.add({
                targets: this.punkoImage,
                designy: initialYScreen,
                duration: 300,
                ease: "Quad.easeIn",
                onComplete: () => {
                    resolve();
                },
            });

            this.scene.tweens.add({
                targets: [this.dialogBubble, this.dialogText],
                alpha: 0,
                duration: 300,
                ease: "Quad.easeOut",
            });
        });

        await slideOutPromise;

        // Clean up game objects after animation completes
        if (this.punkoImage) {
            this.scene.imageManager.destroyImage(this.punkoImage);
            this.punkoImage = null;
        }
        if (this.dialogBubble) {
            this.scene.imageManager.destroyImage(this.dialogBubble);
            this.dialogBubble = null;
        }
        if (this.dialogText) {
            this.dialogText.destroy();
            this.dialogText = null;
        }
    }

    execute() {
        if (this.dontWait) {
            this._runSequence().catch(err => console.error("ShowPunkoAngry", err));
            return Promise.resolve();
        }
        return this._runSequence();
    }
}

export { ShowPunkoAngryEvent };
