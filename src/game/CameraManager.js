import { screenUtils } from "../utils/screen-utils.js";
import { eventBus, events } from "./events/eventBus.js";

// -------------------------------------------------
// Camera Manager - Centralized camera control
// Handles base zoom (viewport-based) and transition zoom (multiplier)
// -------------------------------------------------

const useUICamera = false;

export class CameraManager {
    constructor(scene) {
        this.scene = scene;
        this.mainCamera = scene.cameras.main;
        if (useUICamera) {
            this.uiCamera = scene.cameras.add();
        }

        // Base zoom calculated from viewport size
        this.baseZoom = 1;

        // Transition zoom multiplier (applied on top of base zoom)
        this.transitionZoomMultiplier = 1;

        // Original camera state (for reset functionality)
        this.originalScrollX = 0;
        this.originalScrollY = 0;
        this.originalZoomMultiplier = 1;

        if (useUICamera) {
            eventBus.on(events.gameObject.created, (gameObject, isUI) => this.onGameObjectCreated(gameObject, isUI));
            eventBus.on(events.gameObject.isUIChanged, gameObject => this.onGameObjectIsUiChanged(gameObject));
        }
    }

    onGameObjectCreated(gameObject, isUI) {
        // Support both: object.isUI (our custom classes) and explicit isUI argument (raw Phaser objects like red border)
        const showOnUICamera = isUI !== undefined ? isUI : gameObject.isUI;
        if (showOnUICamera) {
            // UI element: visible on UI camera, hidden from main camera
            this.mainCamera.ignore(gameObject);
        } else {
            // Game element: visible on main camera, hidden from UI camera
            this.uiCamera.ignore(gameObject);
        }
    }

    onGameObjectIsUiChanged(gameObject) {
        if (gameObject) {
            if (gameObject.isUI) {
                this.mainCamera.ignore(gameObject);
            } else {
                this.uiCamera.ignore(gameObject);
            }
        }
    }

    /**
     * Calculate and update base zoom based on viewport size
     * @param {number} viewportWidth - Current viewport width
     * @param {number} viewportHeight - Current viewport height
     */
    updateBaseZoom() {
        this.baseZoom = screenUtils.getScale();
        this.applyZoom();

        // Center camera if not in a transition
        if (!this.scene.cameraTransitionManager || !this.scene.cameraTransitionManager.isPlaying) {
            this.centerOnDesign();
        }
    }

    /**
     * Apply the current zoom to the camera (baseZoom * transitionZoomMultiplier)
     */
    applyZoom() {
        const finalZoom = this.baseZoom * this.transitionZoomMultiplier;
        this.mainCamera.setZoom(finalZoom);
        if (useUICamera) {
            this.uiCamera.setZoom(this.baseZoom);
        }
    }

    /**
     * Animate transition zoom multiplier
     * @param {number} targetMultiplier - Target multiplier
     * @param {number} duration - Animation duration in ms
     * @param {string} easing - Easing function name
     * @returns {Promise} Promise that resolves when animation completes
     */
    animateTransitionZoomMultiplier(targetMultiplier, duration, easing = "Linear") {
        return new Promise(resolve => {
            const easeString = this.getEasing(easing);
            this.scene.tweens.add({
                targets: this,
                transitionZoomMultiplier: targetMultiplier,
                duration: duration,
                ease: easeString,
                onUpdate: () => {
                    this.applyZoom();
                },
                onComplete: () => {
                    resolve();
                },
            });
        });
    }

    /**
     * Pan camera to position
     * @param {number} x - Target scroll X
     * @param {number} y - Target scroll Y
     * @param {number} duration - Animation duration in ms
     * @param {string} easing - Easing function name
     * @returns {Promise} Promise that resolves when pan completes
     */
    panTo(x, y, duration, easing = "Linear") {
        return new Promise(resolve => {
            const easeString = this.getEasing(easing);
            let resolved = false;
            this.mainCamera.pan(x, y, duration, easeString, false, (camera, progress, scrollX, scrollY) => {
                if (progress >= 1 && !resolved) {
                    resolved = true;
                    resolve();
                }
            });
        });
    }

    /**
     * Set camera scroll position immediately
     * @param {number} x - Scroll X
     * @param {number} y - Scroll Y
     */
    setScroll(x, y) {
        this.mainCamera.setScroll(x, y);
    }

    /**
     * Center camera on design area
     */
    centerOnDesign() {
        this.mainCamera.centerOn(screenUtils.getDesignCenterX(), screenUtils.getDesignCenterY());
        if (useUICamera) {
            this.uiCamera.centerOn(screenUtils.getDesignCenterX(), screenUtils.getDesignCenterY());
        }
    }

    /**
     * Store original camera state (for reset functionality)
     */
    storeOriginalState() {
        const centerDesignX = screenUtils.getDesignCenterX();
        const centerDesignY = screenUtils.getDesignCenterY();

        this.originalScrollX = centerDesignX;
        this.originalScrollY = centerDesignY;
        this.originalZoomMultiplier = this.transitionZoomMultiplier;
    }

    /**
     * Reset to original state
     * @param {number} duration - Animation duration in ms
     * @param {string} easing - Easing function name
     * @returns {Promise} Promise that resolves when reset completes
     */
    async resetToOriginal(duration, easing = "Linear") {
        const panPromise = this.panTo(this.originalScrollX, this.originalScrollY, duration, easing);
        const zoomPromise = this.animateTransitionZoomMultiplier(this.originalZoomMultiplier, duration, easing);
        await Promise.all([panPromise, zoomPromise]);
    }

    /**
     * Get Phaser easing function from string name
     * @param {string} easingName - Name of the easing function
     * @returns {string} Phaser easing string
     */
    getEasing(easingName) {
        if (!easingName) {
            return "Linear";
        }

        const easingMap = {
            linear: "Linear",
            easeIn: "Quad.easeIn",
            easeOut: "Quad.easeOut",
            easeInOut: "Quad.easeInOut",
            easeInQuad: "Quad.easeIn",
            easeOutQuad: "Quad.easeOut",
            easeInOutQuad: "Quad.easeInOut",
            easeInCubic: "Cubic.easeIn",
            easeOutCubic: "Cubic.easeOut",
            easeInOutCubic: "Cubic.easeInOut",
        };

        return easingMap[easingName.toLowerCase()] || "Linear";
    }
}
