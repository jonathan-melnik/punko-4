import { wait } from "../../../utils/time-utils.js";
import { versionsConfig } from "../../../config/game-config.js";
import { eventBus, events } from "../../../game/eventBus.js";
import { screenUtils } from "../../../utils/screen-utils.js";

class ShowPunkoThunderEvent {
    constructor(scene, dontWait = false) {
        this.scene = scene;
        this.dontWait = dontWait;
        this.punkoImage = null;
        this.thunderBackground = null;
        this.dialogBubble = null;
        this.dialogText = null;
    }

    async _runSequence() {
        const designHeight = screenUtils.getDesignHeight();
        const initialPunkoX = -220;
        const targetPunkoX = 100;
        const punkoY = designHeight - 120 + (versionsConfig.showPunkoInBoostersMenu?.punkoThunder ? 40 : 0);

        this.thunderBackground = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/thunder-behind-punko",
            x: 150,
            y: punkoY + 20,
            depth: 99, // Behind punko image
            alpha: 0,
            isUI: true,
        });

        const sourceDisplayWidth = this.thunderBackground.displayWidth;
        const sourceDisplayHeight = this.thunderBackground.displayHeight;
        this.thunderBackground.layout = imageObj => {
            const width = sourceDisplayWidth * Math.max(1, this.scene.scale.gameSize.aspectRatio);
            imageObj.setDisplaySize(width * 1.35, sourceDisplayHeight);
        };

        // Create punko-thunder image at bottom center, initially off-screen
        // Use design-space coordinates for imageManager
        this.punkoImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/punko-thunder",
            x: initialPunkoX,
            y: punkoY,
            depth: 100,
            scale: 0.56,
            alpha: 0,
            isUI: true,
        });

        // Convert design-space positions to screen coordinates for tweens
        // This ensures tweens work correctly even if screen size changes

        // Create dialog bubble positioned above punko-thunder (initially hidden)
        this.dialogBubble = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/now-finish-it-dialog-bubble",
            x: targetPunkoX + 120,
            y: punkoY + 20,
            depth: 101,
            scale: 1,
            alpha: 0,
            isUI: true,
        });

        // Slide in punko-thunder and thunder background from bottom (500ms duration)
        // Convert design coordinates to screen coordinates for the tween
        const slideInPromise = new Promise(resolve => {
            this.scene.tweens.add({
                targets: this.punkoImage,
                x: targetPunkoX,
                duration: 300,
                ease: "Quad.easeOut",
                onUpdate: (tween, target, key, current, previous, param) => {
                    this.punkoImage.setAlpha(current);
                },
                onComplete: () => {
                    resolve();
                },
            });

            this.scene.tweens.add({
                targets: this.thunderBackground,
                alpha: 1,
                duration: 300,
                ease: "Quad.easeOut",
            });

            this.scene.tweens.add({
                targets: this.dialogBubble,
                alpha: 1,
                duration: 300,
                ease: "Quad.easeOut",
            });
        });

        await slideInPromise;

        // Wait before hiding: either until a card is selected (boosters flow) or 1.5 seconds
        const waitForCard =
            versionsConfig.hidePunkoWhenCardIsSelected?.punkoThunder && versionsConfig.showPunkoInBoostersMenu?.punkoThunder;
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

        // Slide out punko-thunder and thunder background to bottom (300ms)
        // Convert design coordinates to screen coordinates for the tween
        const slideOutPromise = new Promise(resolve => {
            this.scene.tweens.add({
                targets: [this.thunderBackground],
                alpha: 0,
                duration: 300,
                ease: "Quad.easeOut",
                onUpdate: (tween, target, key, current, previous, param) => {
                    this.thunderBackground.setAlpha(current);
                },
                onComplete: () => {
                    resolve();
                },
            });
            this.scene.tweens.add({
                targets: [this.punkoImage],
                alpha: 0,
                duration: 300,
                ease: "Quad.easeOut",
                onUpdate: (tween, target, key, current, previous, param) => {
                    this.punkoImage.setAlpha(current);
                },
            });

            this.scene.tweens.add({
                targets: [this.dialogBubble, this.dialogText],
                alpha: 0,
                duration: 300,
                ease: "Quad.easeOut",
                onUpdate: (tween, target, key, current, previous, param) => {
                    this.dialogBubble.setAlpha(current);
                },
            });
        });

        await slideOutPromise;

        // Clean up game objects after animation completes
        if (this.punkoImage) {
            this.scene.imageManager.destroyImage(this.punkoImage);
            this.punkoImage = null;
        }
        if (this.thunderBackground) {
            this.scene.imageManager.destroyImage(this.thunderBackground);
            this.thunderBackground = null;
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
            this._runSequence().catch(err => console.error("ShowPunkoThunder", err));
            return Promise.resolve();
        }
        return this._runSequence();
    }
}

export { ShowPunkoThunderEvent };
