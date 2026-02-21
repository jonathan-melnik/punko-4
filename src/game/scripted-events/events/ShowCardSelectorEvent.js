import { wait } from "../../../utils/time-utils.js";
import { eventBus, events } from "../../../game/eventBus.js";
import { versionsConfig } from "../../../config/game-config.js";
import { HandPointerDirection } from "../../../config/enums.js";

/** Max angle in degrees that hand pointer movement can deviate from the default vertical direction (each side). */
const MAX_HAND_POINTER_ANGLE_DEVIATION_DEGREES = 15;

/** Default movement length when movementLength is not set (in world/UI units). */
const DEFAULT_HAND_POINTER_MOVEMENT_LENGTH = 200;

/** Base angle for "vertical" direction: straight up (radians). Y increases downward. */
const VERTICAL_ANGLE_RAD = -Math.PI / 2;

class ShowCardSelectorEvent {
    constructor(scene, withHandPointer = false, dontWait = false, direction = HandPointerDirection.vertical, movementLength = undefined) {
        this.scene = scene;
        this.withHandPointer = withHandPointer;
        this.dontWait = dontWait;
        this.direction = direction;
        this.movementLength = movementLength;
        this.handPointer = null;
        this.cardBorder = null;
        this.animationTween = null;
        this.checkInterval = null;
        this.isCleanedUp = false;
        this.resolvePromise = null;
        this.offsetX = 20;
        // Event listener callbacks (stored so we can remove them on cleanup)
        this.onCardDragStarted = null;
        this.onCardDragCancelled = null;
        this.onCardUsed = null;
    }

    execute() {
        // Show the card selector menu
        if (this.scene.playerHand) {
            this.scene.playerHand.show();
        }

        // Set up event listeners for card drag events
        this.onCardDragStarted = () => {
            this.temporarilyHideHandPointer();
        };
        this.onCardDragCancelled = () => {
            this.restoreHandPointer();
        };
        eventBus.on(events.cardDragManager.dragStarted, this.onCardDragStarted);
        eventBus.on(events.cardDragManager.dragCancelled, this.onCardDragCancelled);

        // Set up listener for cardUsed event to resolve and cleanup
        this.onCardUsed = () => {
            if (this.checkInterval) {
                this.checkInterval.remove();
                this.checkInterval = null;
            }
            this.cleanupHandPointer();
            if (!this.dontWait && this.resolvePromise) {
                this.resolvePromise();
            }
        };
        eventBus.on(events.cardDragManager.cardUsed, this.onCardUsed);

        // Set up check interval for hand pointer animation (only if withHandPointer is true)
        if (this.withHandPointer) {
            this.checkInterval = this.scene.time.addEvent({
                delay: 50, // Check every 50ms
                loop: true,
                callback: () => {
                    if (this.withHandPointer && !this.handPointer && !this.isCleanedUp && !this.scene.isGameOver) {
                        // Start hand pointer animation once cards are visible
                        // Only if not cleaned up and game is not over
                        this.startHandPointerAnimation();
                    }
                },
            });
        }

        // If dontWait is true, resolve immediately without waiting for card to be used
        if (this.dontWait) {
            return Promise.resolve();
        }

        // Wait for a card to be used
        return new Promise(resolve => {
            this.resolvePromise = resolve;
        });
    }

    startHandPointerAnimation() {
        // Wait for card selector to be visible and have cards
        if (
            !this.scene.playerHand ||
            !this.scene.playerHand.isVisible ||
            !this.scene.playerHand.cardButtons ||
            this.scene.playerHand.cardButtons.length === 0
        ) {
            return;
        }

        // Get the first card's position
        const firstCard = this.scene.playerHand.cardButtons[0];
        if (!firstCard) {
            return;
        }

        const cardX = firstCard.x + this.offsetX;
        const cardY = firstCard.y + 20;

        // Create hand pointer image at card position initially
        this.handPointer = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/hand-pointer",
            x: cardX,
            y: cardY,
            origin: { x: 0.5, y: 0.5 },
            depth: 12, // Above card menu depth of 11
            scale: 0.8, // 0.3 * 1.333... (texture was scaled to 75% in atlas)
            isUI: true,
        });

        if (versionsConfig.handPointerWithCardBorder) {
            this.cardBorder = this.scene.imageManager.addImageWithConfig({
                assetKey: "ui/card-border-drag",
                x: cardX,
                y: cardY,
                origin: { x: 0.75, y: 0.8 },
                depth: 11, // Just below hand pointer
                scale: 0.455 * 2,
                isUI: true,
            });
        }

        if (!this.handPointer) {
            return;
        }

        // Create looping animation: card -> center -> card -> center...
        this.animateLoop(cardX, cardY);
    }

    animateLoop(cardX, cardY) {
        if (!this.handPointer || !this.handPointer.active) {
            return;
        }

        this.loopId = 0;
        const targets = [this.handPointer];
        if (this.cardBorder && this.cardBorder.active) {
            targets.push(this.cardBorder);
        }

        const length = this.movementLength != null ? this.movementLength : DEFAULT_HAND_POINTER_MOVEMENT_LENGTH;
        const deviationRad = (MAX_HAND_POINTER_ANGLE_DEVIATION_DEGREES * Math.PI) / 180;
        let alternateRight = true;

        const animateToCenter = () => {
            // Check if hand pointer still exists and is active
            if (!this.handPointer || !this.handPointer.active || this.isCleanedUp) {
                return;
            }

            let angle;
            if (this.direction === HandPointerDirection.vertical) {
                angle = VERTICAL_ANGLE_RAD;
            } else if (this.direction === HandPointerDirection.random) {
                angle = VERTICAL_ANGLE_RAD + (Math.random() * 2 - 1) * deviationRad;
            } else if (this.direction === HandPointerDirection.alternateSides) {
                angle = VERTICAL_ANGLE_RAD + (alternateRight ? 1 : -1) * deviationRad;
                alternateRight = !alternateRight;
            } else {
                angle = VERTICAL_ANGLE_RAD;
            }

            const targetX = cardX + length * Math.cos(angle);
            const targetY = cardY + length * Math.sin(angle);

            this.scene.tweens.add({
                targets,
                alpha: 1,
                duration: 100,
                ease: "Sine.easeIn",
            });
            this.animationTween = this.scene.tweens.add({
                targets: targets,
                x: targetX,
                y: targetY,
                duration: 1000,
                ease: "Sine.easeIn",
                onComplete: async () => {
                    // Check if hand pointer still exists before creating new tweens
                    if (!this.handPointer || !this.handPointer.active) {
                        return;
                    }
                    const myId = ++this.loopId;
                    this.scene.tweens.add({
                        targets,
                        alpha: 0,
                        duration: 200,
                        ease: "Sine.easeIn",
                    });
                    await wait(this.scene, 1000);
                    if (this.loopId !== myId) {
                        return;
                    }
                    if (this.handPointer && this.handPointer.active) {
                        this.handPointer.x = cardX;
                        this.handPointer.y = cardY;
                        if (this.cardBorder && this.cardBorder.active) {
                            this.cardBorder.x = cardX;
                            this.cardBorder.y = cardY;
                        }
                        animateToCenter();
                    }
                },
            });
        };

        animateToCenter();
    }

    /**
     * Temporarily hide the hand pointer (without permanently disabling it)
     * This allows it to be restored later
     */
    temporarilyHideHandPointer() {
        this.loopId = -1;
        // Kill ALL tweens on the hand pointer and card border
        if (this.handPointer) {
            this.scene.tweens.killTweensOf(this.handPointer);
        }
        if (this.cardBorder) {
            this.scene.tweens.killTweensOf(this.cardBorder);
        }
        this.animationTween = null;

        // Hide hand pointer and card border (but don't destroy them or set isCleanedUp)
        if (this.handPointer) {
            this.handPointer.setVisible(false);
        }
        if (this.cardBorder) {
            this.cardBorder.setVisible(false);
        }
    }

    /**
     * Restore the hand pointer if it was enabled
     */
    restoreHandPointer() {
        // Only restore if hand pointer was enabled and not permanently cleaned up
        if (this.withHandPointer && !this.isCleanedUp) {
            // If hand pointer exists, reset it and restart animation from scratch
            if (this.handPointer) {
                const firstCard = this.scene.playerHand?.cardButtons?.[0];
                if (firstCard) {
                    const cardX = firstCard.x + this.offsetX;
                    const cardY = firstCard.y + 20;

                    // Reset hand pointer to starting position and state
                    this.handPointer.x = cardX;
                    this.handPointer.y = cardY;
                    this.handPointer.alpha = 0; // Start with alpha 0 (will fade in at start of animation)
                    this.handPointer.setVisible(true);
                    if (this.cardBorder) {
                        this.cardBorder.x = cardX;
                        this.cardBorder.y = cardY;
                        this.cardBorder.alpha = 0;
                        this.cardBorder.setVisible(true);
                    }

                    // Restart animation from scratch
                    this.animateLoop(cardX, cardY);
                }
            } else {
                // Hand pointer doesn't exist yet, let the check interval recreate it
                // The check interval will call startHandPointerAnimation() when ready
            }
        }
    }

    async cleanupHandPointer() {
        // Mark as cleaned up to prevent recreation
        this.isCleanedUp = true;

        // Remove event listeners
        if (this.onCardDragStarted) {
            eventBus.removeListener(events.cardDragManager.dragStarted, this.onCardDragStarted);
            this.onCardDragStarted = null;
        }
        if (this.onCardDragCancelled) {
            eventBus.removeListener(events.cardDragManager.dragCancelled, this.onCardDragCancelled);
            this.onCardDragCancelled = null;
        }
        if (this.onCardUsed) {
            eventBus.removeListener(events.cardDragManager.cardUsed, this.onCardUsed);
            this.onCardUsed = null;
        }

        // Stop check interval to prevent recreation
        if (this.checkInterval) {
            this.checkInterval.remove();
            this.checkInterval = null;
        }

        // Kill ALL tweens on the hand pointer and card border
        if (this.handPointer) {
            this.scene.tweens.killTweensOf(this.handPointer);
        }
        if (this.cardBorder) {
            this.scene.tweens.killTweensOf(this.cardBorder);
        }
        this.animationTween = null;

        // Destroy hand pointer and card border images
        if (this.handPointer) {
            this.scene.imageManager.destroyImage(this.handPointer);
            this.handPointer = null;
        }
        if (this.cardBorder) {
            this.scene.imageManager.destroyImage(this.cardBorder);
            this.cardBorder = null;
        }
    }
}

export { ShowCardSelectorEvent };
