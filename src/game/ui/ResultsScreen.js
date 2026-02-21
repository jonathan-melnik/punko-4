// -------------------------------------------------
// ResultsScreen - Base class for result screens (win/retry)
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import PatternImages from "./PatternImages.js";

export class ResultsScreen {
    constructor(scene) {
        this.scene = scene;
        this.gradientBackground = null;
        this.patternImages = new PatternImages(scene, 200);
        this.logoImage = null;
        this.logoPulseTween = null;
        this.messageText = null;
        this.isVisible = false;
        this.depth = 200;
        this.created = false;
    }

    create() {
        if (this.created) {
            return;
        }
        this.created = true;
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        // Create gradient background covering the entire screen
        // Gradient from #00d8d5 to #009aec
        this.gradientBackground = this.scene.shapeManager.addGradientRectangle({
            topLeftColor: 0x009aec,
            topRightColor: 0x009aec,
            bottomLeftColor: 0x00d8d5,
            bottomRightColor: 0x00d8d5,
            fillAlpha: 1,
            depth: this.depth,
            isUI: true,
            space: "screen",
            visible: false,
            alpha: 0,
            width: 1,
            height: 1,
            x: 0.5,
            y: 0.5,
        });

        // Create pattern overlay
        this.patternImages.create();

        // Create logo at the top
        this.logoImage = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/logo",
            x: centerX,
            y: centerY - 200,
            depth: this.depth + 1,
            scale: 1,
            alpha: 0,
            isUI: true,
        });
        this.logoImage.setVisible(false);

        // Create message text (implemented by subclasses)
        this.createMessageText();

        // Create buttons (implemented by subclasses)
        this.createButtons();

        // Add pulse animations to logo and buttons
        this.createPulseAnimations();

        // Setup button handlers (implemented by subclasses)
        this.setupButtonHandlers();
    }

    /**
     * Template method: Create message text (must be implemented by subclasses)
     */
    createMessageText() {
        throw new Error("createMessageText() must be implemented by subclass");
    }

    /**
     * Template method: Create buttons (must be implemented by subclasses)
     */
    createButtons() {
        throw new Error("createButtons() must be implemented by subclass");
    }

    /**
     * Template method: Setup button click handlers (must be implemented by subclasses)
     */
    setupButtonHandlers() {
        throw new Error("setupButtonHandlers() must be implemented by subclass");
    }

    /**
     * Template method: Create button-specific pulse animations (must be implemented by subclasses)
     */
    createButtonPulseAnimations() {
        // Default: no button pulse animations
    }

    /**
     * Template method: Hook for screen-specific show logic (e.g., sound)
     */
    onShow() {
        // Default: no additional show logic
    }

    /**
     * Get all buttons that should be shown/hidden (must be implemented by subclasses)
     * @returns {Array} Array of button objects
     */
    getButtons() {
        throw new Error("getButtons() must be implemented by subclass");
    }

    /**
     * Get all button pulse tweens (must be implemented by subclasses)
     * @returns {Array} Array of tween objects corresponding to buttons
     */
    getButtonPulseTweens() {
        throw new Error("getButtonPulseTweens() must be implemented by subclass");
    }

    /**
     * Create pulse animations for logo
     */
    createPulseAnimations() {
        // Pulse animation for logo
        const logoTargetScale = this.logoImage.scaleX * 1.065;
        this.logoPulseTween = this.scene.tweens.add({
            targets: this.logoImage,
            scaleX: logoTargetScale,
            scaleY: logoTargetScale,
            duration: 2800,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut",
        });

        // Create button-specific pulse animations (implemented by subclasses)
        this.createButtonPulseAnimations();
    }

    /**
     * Show the screen with fade in animation
     * @param {number} fadeDuration - Fade in duration in ms (default: 500)
     */
    show(fadeDuration = 500) {
        if (this.isVisible) {
            return;
        }

        this.isVisible = true;

        const buttons = this.getButtons();
        if (!this.gradientBackground || buttons.length === 0) {
            return;
        }

        // Call subclass-specific show hook
        this.onShow();

        // Stop any existing fade tweens (but preserve pulse tweens)
        this.scene.tweens.killTweensOf(this.gradientBackground);
        this.scene.tweens.killTweensOf(this.messageText);
        this.patternImages.getImages().forEach(img => {
            this.scene.tweens.killTweensOf(img);
        });

        // Kill only fade tweens for logo and buttons, not pulse tweens
        const logoFadeTweens = this.scene.tweens.getTweensOf(this.logoImage).filter(t => t !== this.logoPulseTween);
        logoFadeTweens.forEach(t => t.stop());

        const buttonPulseTweens = this.getButtonPulseTweens();
        buttons.forEach((button, index) => {
            const pulseTween = buttonPulseTweens[index] || null;
            const buttonFadeTweens = this.scene.tweens.getTweensOf(button).filter(t => t !== pulseTween);
            buttonFadeTweens.forEach(t => t.stop());
        });

        // Show elements
        this.gradientBackground.setVisible(true);
        this.logoImage.setVisible(true);
        this.messageText.setVisible(true);
        buttons.forEach(button => {
            button.setVisible(true);
        });
        this.patternImages.visible = true;

        // Fade in gradient background
        this.scene.tweens.add({
            targets: this.gradientBackground,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        // Fade in pattern images
        this.scene.tweens.add({
            targets: this.patternImages,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        // Fade in logo
        this.scene.tweens.add({
            targets: this.logoImage,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onUpdate: (tween, target, key, current, previous, param) => {
                this.logoImage.setAlpha(current);
            },
        });

        // Fade in message text
        this.scene.tweens.add({
            targets: this.messageText,
            alpha: 1,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onUpdate: (tween, target, key, current, previous, param) => {
                this.messageText.setAlpha(current);
            },
        });

        // Fade in buttons
        buttons.forEach(button => {
            this.scene.tweens.add({
                targets: button,
                alpha: 1,
                duration: fadeDuration,
                ease: "Quad.easeOut",
                onUpdate: (tween, target, key, current, previous, param) => {
                    button.setAlpha(current);
                },
            });
        });
    }

    /**
     * Hide the screen with fade out animation
     * @param {number} fadeDuration - Fade out duration in ms (default: 500)
     */
    hide(fadeDuration = 500) {
        if (!this.isVisible) {
            return;
        }

        this.isVisible = false;

        const buttons = this.getButtons();
        if (!this.gradientBackground || buttons.length === 0) {
            return;
        }

        // Stop any existing fade tweens (but preserve pulse tweens)
        this.scene.tweens.killTweensOf(this.gradientBackground);
        this.scene.tweens.killTweensOf(this.messageText);
        this.scene.tweens.killTweensOf(this.patternImages);

        // Kill only fade tweens for logo and buttons, not pulse tweens
        const logoFadeTweens = this.scene.tweens.getTweensOf(this.logoImage).filter(t => t !== this.logoPulseTween);
        logoFadeTweens.forEach(t => t.stop());

        const buttonPulseTweens = this.getButtonPulseTweens();
        buttons.forEach((button, index) => {
            const pulseTween = buttonPulseTweens[index] || null;
            const buttonFadeTweens = this.scene.tweens.getTweensOf(button).filter(t => t !== pulseTween);
            buttonFadeTweens.forEach(t => t.stop());
        });

        // Fade out gradient background
        this.scene.tweens.add({
            targets: this.gradientBackground,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.gradientBackground.setVisible(false);
            },
        });

        // Fade out pattern images
        this.scene.tweens.add({
            targets: this.patternImages,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
        });

        // Fade out logo
        this.scene.tweens.add({
            targets: this.logoImage,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.logoImage.setVisible(false);
            },
        });

        // Fade out message text
        this.scene.tweens.add({
            targets: this.messageText,
            alpha: 0,
            duration: fadeDuration,
            ease: "Quad.easeOut",
            onComplete: () => {
                this.messageText.setVisible(false);
            },
        });

        // Fade out buttons
        buttons.forEach(button => {
            this.scene.tweens.add({
                targets: button,
                alpha: 0,
                duration: fadeDuration,
                ease: "Quad.easeOut",
                onComplete: () => {
                    button.setVisible(false);
                },
            });
        });
    }

    layout() {
        if (this.created) {
            this.patternImages.layout();
        }
    }
}
