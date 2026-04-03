// -------------------------------------------------
// RewardsScreen - Full screen overlay with rewards panel and continue button
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { openStoreLink } from "../../utils/browser-utils.js";
import { Confetti } from "./Confetti.js";
import { versionsConfig } from "../../config/game-config.js";
import { soundManager } from "../../managers/sound-manager.js";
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
        this.depth = 198;
        this.confetti = new Confetti(scene, this.depth + 0.5);
        this.skullImage = null;
        this.killsText = null;
        this.enemiesKilled = 56;
        this.totalRewardTypes = 14;
    }

    create() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        this.darkBackground = new DarkOverlay(this.scene, {
            depth: this.depth,
            isUI: true,
        });
        this.scene.imageManager.addImageObject(this.darkBackground);
        this.darkBackground.setVisible(false);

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
        this.continueButton.on("pointerdown", () => {
            if (this.scene) {
                this.scene.ignoreNextTapFromUI = true;
            }
            openStoreLink();
        });

        const topY = centerY - 60;
        this.skullImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/skull",
            x: centerX - 22,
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

        this.killsText = this.scene.textManager.addText({
            text: this.enemiesKilled.toString(),
            x: centerX,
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

    generateRandomRewards() {
        const requiredRewards = [14];
        const resourceRewardsCount = Math.floor(Math.random() * 2) + 1;
        const additionalRewardsCount = Math.min(2 + Math.floor(Math.random() * 3), 6 - resourceRewardsCount - requiredRewards.length);
        const resourceRewards = [11, 12, 13];
        const rewards = [];

        for (let i = 0; i < requiredRewards.length; i++) {
            rewards.push(requiredRewards[i]);
        }

        for (let i = resourceRewards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [resourceRewards[i], resourceRewards[j]] = [resourceRewards[j], resourceRewards[i]];
        }

        for (let i = 0; i < resourceRewardsCount; i++) {
            rewards.push(resourceRewards[i]);
        }

        const availableRewards = [];
        for (let i = 1; i <= this.totalRewardTypes; i++) {
            if (!resourceRewards.includes(i) && !requiredRewards.includes(i)) {
                availableRewards.push(i);
            }
        }

        for (let i = availableRewards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [availableRewards[i], availableRewards[j]] = [availableRewards[j], availableRewards[i]];
        }

        for (let i = 0; i < additionalRewardsCount; i++) {
            rewards.push(availableRewards[i]);
        }

        for (let i = rewards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [rewards[i], rewards[j]] = [rewards[j], rewards[i]];
        }

        return rewards;
    }

    createRewardImages(rewards) {
        this.clearRewardImages();
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();
        const cols = 3;
        const spacingX = 75;
        const spacingY = 75;
        const rows = Math.ceil(rewards.length / cols);
        const gridWidth = (cols - 1) * spacingX;
        const gridHeight = (rows - 1) * spacingY;
        const startX = centerX - gridWidth / 2;
        const startY = centerY - 50 - gridHeight / 2 + 100;

        rewards.forEach((rewardNum, index) => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            const x = startX + col * spacingX;
            const y = startY + row * spacingY;
            const rewardImage = this.scene.imageManager.addImageWithConfig({
                assetKey: `rewards/Reward${rewardNum}`,
                x,
                y,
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

    clearRewardImages() {
        this.rewardImages.forEach(img => {
            if (img) {
                this.scene.tweens.killTweensOf(img);
                this.scene.imageManager.destroyImage(img);
            }
        });
        this.rewardImages = [];
    }

    animateRewardsIn() {
        const popDuration = 300;
        const stagger = 200;
        const targetScale = 0.6;
        this.rewardImages.forEach((rewardImage, index) => {
            if (!rewardImage) return;
            const delay = index * stagger;
            this.scene.time.delayedCall(delay, () => {
                rewardImage.setVisible(true);
                rewardImage.scaleX = 0;
                rewardImage.scaleY = 0;
                rewardImage.setAlpha(1);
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

    show(fadeDuration = 300) {
        if (this.isVisible) {
            return;
        }
        this.isVisible = true;
        if (!this.darkBackground || !this.rewardsPanel || !this.continueButton) {
            return;
        }

        const rewards = this.generateRandomRewards();
        this.createRewardImages(rewards);

        this.scene.tweens.killTweensOf(this.darkBackground);
        this.scene.tweens.killTweensOf(this.rewardsPanel);
        this.scene.tweens.killTweensOf(this.continueButton);
        if (this.skullImage) {
            this.scene.tweens.killTweensOf(this.skullImage);
        }
        if (this.killsText) {
            this.scene.tweens.killTweensOf(this.killsText);
        }

        if (this.playNowPulseTween) {
            this.scene.tweens.killTweensOf(this.continueButton);
            this.playNowPulseTween = null;
        }

        this.darkBackground.setVisible(true);
        this.rewardsPanel.setVisible(true);
        this.continueButton.setVisible(true);
        if (this.skullImage) {
            this.skullImage.setVisible(true);
        }
        if (this.killsText) {
            this.killsText.setVisible(true);
        }

        this.scene.tweens.add({
            targets: this.darkBackground,
            alpha: 0.7,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        this.scene.tweens.add({
            targets: this.rewardsPanel,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.scene?.aimingSystem?.onRewardsPanelShown?.();
                soundManager.playSound("sfx/rewards/better-reward");
                this.animateRewardsIn();
            },
        });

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

        this.continueButton.setScale(0.7);
        this.scene.tweens.add({
            targets: this.continueButton,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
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

        this.confetti.startConfetti();
    }

    hide(fadeDuration = 300) {
        if (!this.isVisible) {
            return;
        }
        this.isVisible = false;
        if (!this.darkBackground || !this.rewardsPanel || !this.continueButton) {
            return;
        }

        this.confetti.stopConfetti();
        this.scene.tweens.killTweensOf(this.darkBackground);
        this.scene.tweens.killTweensOf(this.rewardsPanel);
        this.scene.tweens.killTweensOf(this.continueButton);
        if (this.skullImage) {
            this.scene.tweens.killTweensOf(this.skullImage);
        }
        if (this.killsText) {
            this.scene.tweens.killTweensOf(this.killsText);
        }
        if (this.playNowPulseTween) {
            this.scene.tweens.killTweensOf(this.continueButton);
            this.playNowPulseTween = null;
        }
        this.rewardImages.forEach(img => {
            if (img) {
                this.scene.tweens.killTweensOf(img);
            }
        });

        this.scene.tweens.add({
            targets: this.darkBackground,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.darkBackground.setVisible(false);
            },
        });
        this.scene.tweens.add({
            targets: this.rewardsPanel,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.rewardsPanel.setVisible(false);
            },
        });
        this.scene.tweens.add({
            targets: this.continueButton,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.continueButton.setVisible(false);
            },
        });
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
        this.scene.time.delayedCall(fadeDuration + 50, () => {
            this.clearRewardImages();
        });
    }
}
