// -------------------------------------------------
// Confetti - Animated confetti effect
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { eventBus, events } from "../eventBus.js";

export class Confetti {
    constructor(scene, depth = 199.5) {
        this.scene = scene;
        this.depth = depth;
        this.confettiPieces = [];
        this.confettiSpawnTimer = null;
        // this.confettiColors = [0xff0000, 0xff8800, 0xffff00, 0x00ff00, 0x0088ff, 0xff00ff]; // Rainbow colors
        this.confettiColors = [0xdf6fe8, 0x56fcfc, 0xfffffb7d];
    }

    /**
     * Create a single confetti piece
     * @returns {Phaser.GameObjects.Rectangle} The confetti piece
     */
    createConfettiPiece() {
        const vpLeft = screenUtils.getViewportLeftInDesign();
        const vpRight = screenUtils.getViewportRightInDesign();
        const vpTop = screenUtils.getViewportTopInDesign();

        // Random starting position across viewport width in design space, starting above viewport
        const startX = vpLeft + Math.random() * (vpRight - vpLeft);
        const startY = vpTop - 10; // Start above viewport in design units

        // Random color from rainbow array
        const color = this.confettiColors[Math.floor(Math.random() * this.confettiColors.length)];

        // Random size (8-16 design units) — camera zoom handles scaling
        const size = 8 + Math.random() * 8;
        const sizeX = size * (1.2 + Math.random() * 0.6);
        const sizeY = size;

        // Create rectangle confetti piece
        const confetti = this.scene.add.rectangle(startX, startY, sizeX, sizeY, color);
        confetti.setDepth(this.depth); // Above background but below win label
        confetti.setRotation(Math.random() * Math.PI * 2); // Random initial rotation

        // Assign to UI camera if available
        eventBus.emit(events.gameObject.created, confetti, true);

        return confetti;
    }

    /**
     * Animate a confetti piece falling
     * @param {Phaser.GameObjects.Rectangle} confetti - The confetti piece to animate
     */
    animateConfettiPiece(confetti) {
        const vpBottom = screenUtils.getViewportBottomInDesign();

        // Random duration (2-4 seconds)
        const duration = 2000 + Math.random() * 2000;

        // Random horizontal drift (~±50 design units
        const driftAmount = (Math.random() - 0.5) * 100;
        const endX = confetti.x + driftAmount;

        // End position below viewport in design units
        const endY = vpBottom + 20;

        // Random rotation amount (1-3 full rotations)
        const rotationAmount = (1 + Math.random() * 2) * Math.PI * 2 * (Math.random() > 0.5 ? 1 : -1);

        // Animate falling with horizontal drift
        this.scene.tweens.add({
            targets: confetti,
            x: endX,
            y: endY,
            rotation: confetti.rotation + rotationAmount,
            alpha: 0,
            duration: duration,
            ease: "Sine.easeIn",
            onComplete: () => {
                // Remove from array and destroy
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

    /**
     * Spawn a new confetti piece and animate it
     */
    spawnConfetti() {
        const confetti = this.createConfettiPiece();
        this.confettiPieces.push(confetti);
        this.animateConfettiPiece(confetti);
    }

    /**
     * Start continuous confetti spawning
     */
    startConfetti() {
        // Stop any existing confetti first
        this.stopConfetti();

        // Spawn confetti every 100-200ms
        this.confettiSpawnTimer = this.scene.time.addEvent({
            delay: 100 + Math.random() * 100,
            callback: () => {
                this.spawnConfetti();
            },
            loop: true,
        });
    }

    /**
     * Stop confetti spawning and clean up all confetti pieces
     */
    stopConfetti() {
        // Stop the spawn timer
        if (this.confettiSpawnTimer) {
            this.confettiSpawnTimer.remove();
            this.confettiSpawnTimer = null;
        }

        // Clean up all active confetti pieces
        this.confettiPieces.forEach(confetti => {
            // Kill any tweens on this confetti
            this.scene.tweens.killTweensOf(confetti);
            // Destroy the confetti
            if (confetti && confetti.active) {
                confetti.destroy();
            }
        });

        // Clear the array
        this.confettiPieces = [];
    }
}
