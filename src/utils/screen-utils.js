// -------------------------------------------------
// Screen Utils - Provides coordinate and scale conversion
// Converts between design-space pixels and screen pixels
// -------------------------------------------------

class ScreenUtils {
    constructor() {
        this.DESIGN_WIDTH = 360;
        this.DESIGN_HEIGHT = 760;

        this.viewportWidth = 0;
        this.viewportHeight = 0;

        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.gameWidth = 0;
        this.gameHeight = 0;
    }

    // Calculates scale and offsets to maintain 9:19 aspect ratio
    update(viewportWidth, viewportHeight) {
        this.viewportWidth = viewportWidth;
        this.viewportHeight = viewportHeight;

        const targetRatio = this.DESIGN_WIDTH / this.DESIGN_HEIGHT;
        const viewportRatio = viewportWidth / viewportHeight;

        if (viewportRatio > targetRatio) {
            this.gameWidth = viewportHeight * targetRatio;
            this.gameHeight = viewportHeight;
            this.offsetX = (viewportWidth - this.gameWidth) / 2;
            this.offsetY = 0;
        } else {
            this.gameWidth = viewportWidth;
            this.gameHeight = viewportWidth / targetRatio;
            this.offsetX = 0;
            this.offsetY = (viewportHeight - this.gameHeight) / 2;
        }

        this.scale = this.gameWidth / this.DESIGN_WIDTH;
    }

    getScale() {
        return this.scale;
    }

    designToScreenX(designX) {
        if (this.scale === 0) return designX;
        return this.offsetX + designX * this.scale;
    }

    designToScreenY(designY) {
        if (this.scale === 0) return designY;
        return this.offsetY + designY * this.scale;
    }

    designToScreenPosition(designX, designY) {
        return {
            x: this.designToScreenX(designX),
            y: this.designToScreenY(designY),
        };
    }

    screenToDesignX(screenX) {
        if (this.scale === 0) return screenX;
        return (screenX - this.offsetX) / this.scale;
    }

    screenToDesignY(screenY) {
        if (this.scale === 0) return screenY;
        return (screenY - this.offsetY) / this.scale;
    }

    getViewportLeftInDesign() {
        return this.screenToDesignX(0);
    }
    getViewportRightInDesign() {
        return this.screenToDesignX(this.viewportWidth);
    }
    getViewportTopInDesign() {
        return this.screenToDesignY(0);
    }
    getViewportBottomInDesign() {
        return this.screenToDesignY(this.viewportHeight);
    }

    screenToDesignValue(value) {
        return value / this.scale;
    }

    designToScreenValue(value) {
        return value * this.scale;
    }

    getDesignWidth() {
        return this.DESIGN_WIDTH;
    }

    getDesignHeight() {
        return this.DESIGN_HEIGHT;
    }

    getDesignCenterX() {
        return this.DESIGN_WIDTH / 2;
    }

    getDesignCenterY() {
        return this.DESIGN_HEIGHT / 2;
    }
}

export const screenUtils = new ScreenUtils();
