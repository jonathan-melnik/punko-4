// -------------------------------------------------
// RewardsScreen - Full screen overlay with rewards panel and continue button
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { openStoreLink } from "../../utils/browser-utils.js";
import { Confetti } from "./Confetti.js";
import { versionsConfig } from "../../config/game-config.js";
import DarkOverlay from "../fx/DarkOverlay.js";

export class RewardsScreen {
    constructor(scene) {
        this.scene = scene;
        this.darkBackground = null;
        this.rewardsPanel = null;
        this.rewardImages = [];
        this.continueButton = null;
        this.playNowPulseTween = null;
        this.isVisible = false;
        this.depth = 198; // Below win screen (199)
        this.confetti = new Confetti(scene, this.depth + 0.5);
        this.onContinueCallback = null;
        this.skullImage = null;
        this.killsText = null;
        this.enemiesKilled = 56; // Mock value
        this.totalRewardTypes = 14;
    }

    create() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        // Create dark background covering the entire screen (black-pixel, semi-transparent)
        this.darkBackground = new DarkOverlay(this.scene, {
            depth: this.depth,
            isUI: true,
        });
        this.scene.imageManager.addImageObject(this.darkBackground);
        this.darkBackground.setVisible(false);

        // Create rewards panel (centered)
        this.rewardsPanel = this.scene.imageManager.addImageWithConfig({
            assetKey: "RewardsPanel",
            x: centerX,
            y: centerY - 50,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 1,
            alpha: 0,
            isUI: true,
            scale: 0.6,
        });

        if (!this.rewardsPanel) {
            console.warn("RewardsScreen: Failed to load RewardsPanel asset");
            return;
        }
        this.rewardsPanel.setVisible(false);

        // Create play now button
        this.continueButton = this.scene.imageManager.addImageWithConfig({
            assetKey: versionsConfig.useNextLevelButtonInsteadOfPlayNow ? "ui/next-level-button" : "ui/play-now-button",
            x: centerX,
            y: centerY + 220,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 10,
            scale: 0.7,
            alpha: 0,
            isUI: true,
        });

        if (!this.continueButton) {
            console.warn(
                `RewardsScreen: Failed to load ${versionsConfig.useNextLevelButtonInsteadOfPlayNow ? "next-level-button" : "play-now-button"} asset`
            );
            return;
        }
        this.continueButton.setVisible(false);
        this.continueButton.setInteractive({ useHandCursor: true });

        // Setup button click handler
        this.continueButton.on("pointerdown", () => {
            // Tell the scene to ignore this tap in its global tap handler
            if (this.scene) {
                this.scene.ignoreNextTapFromUI = true;
            }

            // Open Google Play Store to punko.io game
            openStoreLink();

            // Do not hide the rewards screen - keep it visible
        });

        // Create skull image and kills text at the top center
        const topY = centerY - 60; // Position above the rewards panel

        // Create skull image (smaller than in SurviveTheZombies - scale 0.2 instead of 0.3)
        this.skullImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/skull",
            x: centerX - 22, // Position to the left of the text
            y: topY,
            origin: { x: 0.5, y: 0.5 },
            depth: this.depth + 1,
            alpha: 0,
            scale: 0.28,
            isUI: true,
        });

        if (this.skullImage) {
            this.skullImage.setVisible(false);
        }

        // Create kills text
        this.killsText = this.scene.textManager.addText({
            text: this.enemiesKilled.toString(),
            x: centerX, // Position to the right of the skull
            y: topY,
            fontSize: "40px",
            fill: "#ffffff",
            fontFamily: "'Lilita One', Arial, sans-serif",
            align: "left",
            strokeColor: "#000000",
            strokeThickness: 10,
            origin: { x: 0, y: 0.5 },
            depth: this.depth + 1,
            alpha: 0,
            isUI: true,
            scale: 0.5,
        });

        if (this.killsText) {
            this.killsText.setVisible(false);
        }
    }

    /**
     * Set the callback to be called when play now button is pressed
     * @param {Function} callback - The callback function
     */
    setOnContinueCallback(callback) {
        this.onContinueCallback = callback;
    }

    /**
     * Generate a random selection of rewards
     * Always includes rewards 16 and 17, plus 2-4 random others
     * No duplicates allowed
     * @returns {number[]} Array of reward numbers (1-18)
     */
    generateRandomRewards() {
        const requiredRewards = [14];
        const resourceRewardsCount = Math.floor(Math.random() * 2) + 1; // 1 or 2
        const additionalRewardsCount = Math.min(2 + Math.floor(Math.random() * 3), 6 - resourceRewardsCount - requiredRewards.length); // 2, 3, or 4
        const resourceRewards = [11, 12, 13];
        // Start with required rewards 16 and 17
        const rewards = [];

        // Add required rewards to rewards array
        for (let i = 0; i < requiredRewards.length; i++) {
            rewards.push(requiredRewards[i]);
        }

        // Shuffle required rewards
        for (let i = resourceRewards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [resourceRewards[i], resourceRewards[j]] = [resourceRewards[j], resourceRewards[i]];
        }

        // Add required rewards to rewards array
        for (let i = 0; i < resourceRewardsCount; i++) {
            rewards.push(resourceRewards[i]);
        }

        // Available rewards (1-18 excluding 16 and 17)
        const availableRewards = [];
        for (let i = 1; i <= this.totalRewardTypes; i++) {
            if (!resourceRewards.includes(i) && !requiredRewards.includes(i)) {
                availableRewards.push(i);
            }
        }

        // Shuffle available rewards
        for (let i = availableRewards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [availableRewards[i], availableRewards[j]] = [availableRewards[j], availableRewards[i]];
        }

        // Add random rewards
        for (let i = 0; i < additionalRewardsCount; i++) {
            rewards.push(availableRewards[i]);
        }

        // Shuffle final array so 16 and 17 aren't always first
        for (let i = rewards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [rewards[i], rewards[j]] = [rewards[j], rewards[i]];
        }

        return rewards;
    }

    /**
     * Create reward images and position them in a grid
     * @param {number[]} rewards - Array of reward numbers
     */
    createRewardImages(rewards) {
        // Clear any existing reward images
        this.clearRewardImages();

        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        // Grid configuration
        const cols = 3;
        const spacingX = 75; // Horizontal spacing between rewards
        const spacingY = 75; // Vertical spacing between rewards

        // Calculate grid dimensions
        const rows = Math.ceil(rewards.length / cols);
        const gridWidth = (cols - 1) * spacingX;
        const gridHeight = (rows - 1) * spacingY;

        // Starting position (top-left of grid, centered on panel)
        const startX = centerX - gridWidth / 2;
        const startY = centerY - 50 - gridHeight / 2 + 100;

        rewards.forEach((rewardNum, index) => {
            const col = index % cols;
            const row = Math.floor(index / cols);

            const x = startX + col * spacingX;
            const y = startY + row * spacingY;

            const rewardImage = this.scene.imageManager.addImageWithConfig({
                assetKey: `rewards/Reward${rewardNum}`,
                x: x,
                y: y,
                origin: { x: 0.5, y: 0.5 },
                depth: this.depth + 2 + index,
                alpha: 0,
                scale: 0,
                isUI: true,
            });

            if (rewardImage) {
                rewardImage.setVisible(false);
                this.rewardImages.push(rewardImage);
            } else {
                console.warn(`RewardsScreen: Failed to load Reward${rewardNum} asset`);
            }
        });
    }

    /**
     * Clear all reward images
     */
    clearRewardImages() {
        this.rewardImages.forEach(img => {
            if (img) {
                this.scene.tweens.killTweensOf(img);
                this.scene.imageManager.destroyImage(img);
            }
        });
        this.rewardImages = [];
    }

    /**
     * Animate rewards popping in one by one
     * 300ms per pop, starting 100ms before previous finishes (200ms stagger)
     */
    animateRewardsIn() {
        const popDuration = 300;
        const stagger = 200; // Start 100ms before previous finishes (300 - 100 = 200)
        const targetScale = 0.6; // Target scale for rewards

        this.rewardImages.forEach((rewardImage, index) => {
            if (!rewardImage) return;

            const delay = index * stagger;

            this.scene.time.delayedCall(delay, () => {
                rewardImage.setVisible(true);
                rewardImage.scaleX = 0;
                rewardImage.scaleY = 0;
                rewardImage.setAlpha(1);

                // Pop in animation with Back ease for bounce effect
                this.scene.tweens.add({
                    targets: rewardImage,
                    scaleX: targetScale,
                    scaleY: targetScale,
                    duration: popDuration,
                    ease: "Back.easeOut",
                });
            });
        });
    }

    /**
     * Show the rewards screen with fade in animation
     * @param {number} fadeDuration - Fade in duration in ms (default: 300)
     */
    show(fadeDuration = 300) {
        if (this.isVisible) {
            return;
        }

        this.isVisible = true;

        if (!this.darkBackground || !this.rewardsPanel || !this.continueButton) {
            return;
        }

        // Generate random rewards
        const rewards = this.generateRandomRewards();

        // Create reward images
        this.createRewardImages(rewards);

        // Stop any existing fade tweens
        this.scene.tweens.killTweensOf(this.darkBackground);
        this.scene.tweens.killTweensOf(this.rewardsPanel);
        this.scene.tweens.killTweensOf(this.continueButton);
        if (this.skullImage) {
            this.scene.tweens.killTweensOf(this.skullImage);
        }
        if (this.killsText) {
            this.scene.tweens.killTweensOf(this.killsText);
        }

        // Stop pulse tween if it exists
        if (this.playNowPulseTween) {
            this.scene.tweens.killTweensOf(this.continueButton);
            this.playNowPulseTween = null;
        }

        // Show elements
        this.darkBackground.setVisible(true);
        this.rewardsPanel.setVisible(true);
        this.continueButton.setVisible(true);
        if (this.skullImage) {
            this.skullImage.setVisible(true);
        }
        if (this.killsText) {
            this.killsText.setVisible(true);
        }

        // Fade in dark background
        this.scene.tweens.add({
            targets: this.darkBackground,
            alpha: 0.7,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        // Fade in rewards panel
        this.scene.tweens.add({
            targets: this.rewardsPanel,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                // After panel fades in, animate rewards
                this.animateRewardsIn();
            },
        });

        // Fade in skull and kills text
        if (this.skullImage) {
            this.scene.tweens.add({
                targets: this.skullImage,
                alpha: 1,
                duration: fadeDuration,
                ease: "Quad.easeOut",
            });
        }
        if (this.killsText) {
            this.scene.tweens.add({
                targets: this.killsText,
                alpha: 1,
                duration: fadeDuration,
                ease: "Quad.easeOut",
            });
        }

        // Fade in play now button
        this.continueButton.setScale(0.7);
        this.scene.tweens.add({
            targets: this.continueButton,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                // Start pulse animation for play now button
                const targetScale = this.continueButton.scaleX * 1.1;
                this.playNowPulseTween = this.scene.tweens.add({
                    targets: this.continueButton,
                    scaleX: targetScale,
                    scaleY: targetScale,
                    duration: 800,
                    yoyo: true,
                    repeat: -1,
                    ease: "Sine.easeInOut",
                });
            },
        });

        // Start confetti effect
        this.confetti.startConfetti();
    }

    /**
     * Hide the rewards screen with fade out animation
     * @param {number} fadeDuration - Fade out duration in ms (default: 300)
     */
    hide(fadeDuration = 300) {
        if (!this.isVisible) {
            return;
        }

        this.isVisible = false;

        if (!this.darkBackground || !this.rewardsPanel || !this.continueButton) {
            return;
        }

        // Stop confetti effect
        this.confetti.stopConfetti();

        // Stop any existing fade tweens
        this.scene.tweens.killTweensOf(this.darkBackground);
        this.scene.tweens.killTweensOf(this.rewardsPanel);
        this.scene.tweens.killTweensOf(this.continueButton);
        if (this.skullImage) {
            this.scene.tweens.killTweensOf(this.skullImage);
        }
        if (this.killsText) {
            this.scene.tweens.killTweensOf(this.killsText);
        }

        // Stop pulse tween if it exists
        if (this.playNowPulseTween) {
            this.scene.tweens.killTweensOf(this.continueButton);
            this.playNowPulseTween = null;
        }

        // Kill tweens on reward images
        this.rewardImages.forEach(img => {
            if (img) {
                this.scene.tweens.killTweensOf(img);
            }
        });

        // Fade out dark background
        this.scene.tweens.add({
            targets: this.darkBackground,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.darkBackground.setVisible(false);
            },
        });

        // Fade out rewards panel
        this.scene.tweens.add({
            targets: this.rewardsPanel,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.rewardsPanel.setVisible(false);
            },
        });

        // Fade out play now button
        this.scene.tweens.add({
            targets: this.continueButton,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.continueButton.setVisible(false);
            },
        });

        // Fade out skull and kills text
        if (this.skullImage) {
            this.scene.tweens.add({
                targets: this.skullImage,
                alpha: 0,
                duration: fadeDuration,
                ease: "Quad.easeOut",
                onComplete: () => {
                    this.skullImage.setVisible(false);
                },
            });
        }
        if (this.killsText) {
            this.scene.tweens.add({
                targets: this.killsText,
                alpha: 0,
                duration: fadeDuration,
                ease: "Quad.easeOut",
                onComplete: () => {
                    this.killsText.setVisible(false);
                },
            });
        }

        // Fade out reward images
        this.rewardImages.forEach(img => {
            if (img) {
                this.scene.tweens.add({
                    targets: img,
                    alpha: 0,
                    duration: fadeDuration,
                    ease: "Quad.easeOut",
                    onComplete: () => {
                        img.setVisible(false);
                    },
                });
            }
        });

        // Clear reward images after fade out
        this.scene.time.delayedCall(fadeDuration + 50, () => {
            this.clearRewardImages();
        });
    }
}
