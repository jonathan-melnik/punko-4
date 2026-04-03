// -------------------------------------------------
// Confetti - Animated confetti effect
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { eventBus, events } from "../events/eventBus.js";

export class Confetti {
    constructor(scene, depth = 199.5) {
        this.scene = scene;
        this.depth = depth;
        this.confettiPieces = [];
        this.confettiSpawnTimer = null;
        this.confettiColors = [0xdf6fe8, 0x56fcfc, 0xfffb7d];
    }

    createConfettiPiece() {
        const vpLeft = screenUtils.getViewportLeftInDesign();
        const vpRight = screenUtils.getViewportRightInDesign();
        const vpTop = screenUtils.getViewportTopInDesign();
        const startX = vpLeft + Math.random() * (vpRight - vpLeft);
        const startY = vpTop - 10;
        const color = this.confettiColors[Math.floor(Math.random() * this.confettiColors.length)];
        const size = 8 + Math.random() * 8;
        const sizeX = size * (1.2 + Math.random() * 0.6);
        const sizeY = size;

        const confetti = this.scene.add.rectangle(startX, startY, sizeX, sizeY, color);
        confetti.setDepth(this.depth);
        confetti.setRotation(Math.random() * Math.PI * 2);
        eventBus.emit(events.gameObject.created, confetti, true);
        return confetti;
    }

    animateConfettiPiece(confetti) {
        const vpBottom = screenUtils.getViewportBottomInDesign();
        const duration = 2000 + Math.random() * 2000;
        const driftAmount = (Math.random() - 0.5) * 100;
        const endX = confetti.x + driftAmount;
        const endY = vpBottom + 20;
        const rotationAmount = (1 + Math.random() * 2) * Math.PI * 2 * (Math.random() > 0.5 ? 1 : -1);

        this.scene.tweens.add({
            targets: confetti,
            x: endX,
            y: endY,
            rotation: confetti.rotation + rotationAmount,
            alpha: 0,
            duration,
            ease: "Sine.easeIn",
            onComplete: () => {
                const index = this.confettiPieces.indexOf(confetti);
                if (index > -1) {
                    this.confettiPieces.splice(index, 1);
                }
                if (confetti && confetti.active) {
                    confetti.destroy();
                }
            },
        });
    }

    spawnConfetti() {
        const confetti = this.createConfettiPiece();
        this.confettiPieces.push(confetti);
        this.animateConfettiPiece(confetti);
    }

    startConfetti() {
        this.stopConfetti();
        this.confettiSpawnTimer = this.scene.time.addEvent({
            delay: 100 + Math.random() * 100,
            callback: () => {
                this.spawnConfetti();
            },
            loop: true,
        });
    }

    stopConfetti() {
        if (this.confettiSpawnTimer) {
            this.confettiSpawnTimer.remove();
            this.confettiSpawnTimer = null;
        }

        this.confettiPieces.forEach(confetti => {
            this.scene.tweens.killTweensOf(confetti);
            if (confetti && confetti.active) {
                confetti.destroy();
            }
        });
        this.confettiPieces = [];
    }
}
