import { wait } from "../../../utils/time-utils.js";
import { versionsConfig } from "../../../config/game-config.js";
import { eventBus, events } from "../../../game/eventBus.js";

class ShowPunkoWithCardsEvent {
    constructor(scene, text = "Wipe out\nthe zombies!".toUpperCase(), dontWait = false) {
        this.scene = scene;
        this.text = text;
        this.dontWait = dontWait;
        this.punkoImage = null;
        this.dialogBubble = null;
        this.dialogText = null;
    }

    async _runSequence() {
        const { screenUtils } = await import("../../../utils/screen-utils.js");

        const designHeight = screenUtils.getDesignHeight();
        const punkoX = 100;
        const initialPunkoY = designHeight + 220;
        const targetPunkoY = designHeight - 120 + (versionsConfig.showPunkoInBoostersMenu?.punkoWithCards ? 40 : 0);
        this.punkoImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/punko-with-cards",
            x: punkoX,
            y: initialPunkoY,
            depth: 100,
            scale: 0.56,
            alpha: 1,
            isUI: true,
        });

        // Create dialog bubble positioned above punko-with-cards (initially hidden)
        this.dialogBubble = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/wipe-out-the-zombies-dialog-bubble",
            x: punkoX + 120,
            y: targetPunkoY - 70,
            depth: 101,
            scale: 0.8,
            alpha: 0,
            isUI: true,
        });

        // Slide in punko-with-cards from bottom (500ms duration)
        // Note: we cannot use y in the tween because it doesn't call setY on the image object.
        // Instead we create a tweenable object and we apply the y to the image object in the onUpdate callback.
        const slideInPromise = new Promise(resolve => {
            this.scene.tweens.add({
                targets: this.punkoImage,
                y: targetPunkoY,
                duration: 500,
                ease: "Quad.easeOut",
                onComplete: () => {
                    resolve();
                },
            });
        });

        // Show dialog bubble and text (fade in, 300ms)
        this.scene.tweens.add({
            targets: [this.dialogBubble],
            alpha: 1,
            duration: 300,
            delay: 200,
            ease: "Quad.easeOut",
            onUpdate: (tween, target, key, current, previous, param) => {
                this.dialogBubble.setAlpha(current);
            },
        });

        await slideInPromise;

        // Wait before hiding: either until a card is selected (boosters flow) or 1 second
        const waitForCard =
            versionsConfig.hidePunkoWhenCardIsSelected?.punkoWithCards && versionsConfig.showPunkoInBoostersMenu?.punkoWithCards;
        if (waitForCard) {
            await new Promise(resolve => {
                const handler = () => {
                    eventBus.removeListener(events.boostersMenu.cardSelected, handler);
                    resolve();
                };
                eventBus.on(events.boostersMenu.cardSelected, handler);
            });
        } else {
            await wait(this.scene, 1000);
        }

        // Slide out punko-with-cards to bottom (300ms)
        // Same pattern: tween a state object's designY and apply via setPosition in onUpdate
        const slideOutPromise = new Promise(resolve => {
            this.scene.tweens.add({
                targets: this.punkoImage,
                designy: initialPunkoY,
                duration: 300,
                ease: "Quad.easeIn",
                onComplete: () => {
                    resolve();
                },
            });

            this.scene.tweens.add({
                targets: this.dialogText ? [this.dialogBubble, this.dialogText] : [this.dialogBubble],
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
            this._runSequence().catch(err => console.error("ShowPunkoWithCards", err));
            return Promise.resolve();
        }
        return this._runSequence();
    }
}

export { ShowPunkoWithCardsEvent };
