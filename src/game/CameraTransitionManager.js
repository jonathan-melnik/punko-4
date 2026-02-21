import { screenUtils } from "../utils/screen-utils.js";
import phaser from "phaser";

// -------------------------------------------------
// Camera Transition Manager - Handles scripted camera transitions
// -------------------------------------------------

export class CameraTransitionManager {
    constructor(scene, cameraManager) {
        this.scene = scene;
        this.cameraManager = cameraManager;
        this.isPlaying = false;
        this.currentSequence = null;
        this.isZoomedIn = false;
        this.isTogglingZoom = false;
    }

    /**
     * Execute a zoomTo transition
     * @param {Object} transition - Transition config
     * @returns {Promise} Promise that resolves when transition completes
     */
    async executeZoomTo(transition) {
        const { x, y, zoom, duration, easing, pause } = transition;

        // Convert design space coordinates to screen space
        const screenPos = { x, y };

        // Handle pause if needed (per-transition pause)
        let wasPausedBefore = null;
        if (pause) {
            wasPausedBefore = this.scene.isPaused;
            this.scene.isPaused = true;
        }

        const targetScrollX = screenPos.x;
        const targetScrollY = screenPos.y;

        // zoom parameter is a multiplier of baseZoom
        const targetZoomMultiplier = zoom;

        // Create promises for both pan and zoom
        const panPromise = this.cameraManager.panTo(targetScrollX, targetScrollY, duration, easing);
        const zoomPromise = this.cameraManager.animateTransitionZoomMultiplier(targetZoomMultiplier, duration, easing);

        await Promise.all([panPromise, zoomPromise]);

        // Restore pause state if we changed it
        if (pause && wasPausedBefore !== null) {
            this.scene.isPaused = wasPausedBefore;
        }
    }

    /**
     * Execute a panTo transition
     * @param {Object} transition - Transition config
     * @returns {Promise} Promise that resolves when transition completes
     */
    async executePanTo(transition) {
        const { x, y, duration, easing, pause } = transition;

        // Convert design space coordinates to screen space
        const screenPos = screenUtils.designToScreenPosition(x, y);

        // Handle pause if needed (per-transition pause)
        let wasPausedBefore = null;
        if (pause) {
            wasPausedBefore = this.scene.isPaused;
            this.scene.isPaused = true;
        }

        const cameraWidth = this.cameraManager.mainCamera.width;
        const cameraHeight = this.cameraManager.mainCamera.height;

        // Calculate target scroll position to center on the target
        const targetScrollX = screenPos.x - cameraWidth / 2;
        const targetScrollY = screenPos.y - cameraHeight / 2;

        await this.cameraManager.panTo(targetScrollX, targetScrollY, duration, easing);

        // Restore pause state if we changed it
        if (pause && wasPausedBefore !== null) {
            this.scene.isPaused = wasPausedBefore;
        }
    }

    /**
     * Execute a wait transition
     * @param {Object} transition - Transition config
     * @returns {Promise} Promise that resolves when wait completes
     */
    async executeWait(transition) {
        const { duration, pause } = transition;

        // Handle pause if needed (per-transition pause)
        let wasPausedBefore = null;
        if (pause) {
            wasPausedBefore = this.scene.isPaused;
            this.scene.isPaused = true;
        }

        return new Promise(resolve => {
            this.scene.time.delayedCall(duration, () => {
                // Restore pause state if we changed it
                if (pause && wasPausedBefore !== null) {
                    this.scene.isPaused = wasPausedBefore;
                }
                resolve();
            });
        });
    }

    /**
     * Execute a rumble transition (camera shake)
     * @param {Object} transition - Transition config
     * @param {number} transition.duration - Duration of rumble in ms (default: 500)
     * @param {number} transition.intensity - Shake intensity in pixels (default: 10)
     * @returns {Promise} Promise that resolves when rumble completes
     */
    async executeShake(transition) {
        const { duration = 500, intensity = 0.001, delay } = transition;
        const camera = this.cameraManager.mainCamera;
        const scene = this.scene;
        function shake() {
            camera.shake(duration, intensity);
            // tween the intensity from 0 to double intensity and yoyo
            scene.tweens.add({
                targets: camera.shakeEffect.intensity,
                x: intensity * 2,
                y: intensity * 2,
                duration: duration,
                ease: "Linear",
            });
        }
        if (delay) {
            await scene.time.delayedCall(delay, () => {
                shake();
            });
        } else {
            shake();
        }
    }

    /**
     * Execute a reset transition
     * @param {Object} transition - Transition config
     * @returns {Promise} Promise that resolves when reset completes
     */
    async executeReset(transition) {
        const { duration = 1000, easing, pause } = transition;

        // Handle pause if needed (per-transition pause)
        let wasPausedBefore = null;
        if (pause) {
            wasPausedBefore = this.scene.isPaused;
            this.scene.isPaused = true;
        }

        await this.cameraManager.resetToOriginal(duration, easing);

        // Restore pause state if we changed it
        if (pause && wasPausedBefore !== null) {
            this.scene.isPaused = wasPausedBefore;
        }
    }

    /**
     * Execute a single transition
     * @param {Object} transition - Transition config object
     * @returns {Promise} Promise that resolves when transition completes
     */
    async executeTransition(transition) {
        if (!transition || !transition.type) {
            console.warn("Invalid transition:", transition);
            return Promise.resolve();
        }

        switch (transition.type) {
            case "zoomTo":
                return this.executeZoomTo(transition);
            case "panTo":
                return this.executePanTo(transition);
            case "wait":
                return this.executeWait(transition);
            case "reset":
                return this.executeReset(transition);
            case "shake":
                return this.executeShake(transition);
            default:
                console.warn("Unknown transition type:", transition.type);
                return Promise.resolve();
        }
    }

    /**
     * Play a sequence of transitions
     * @param {Array} sequence - Array of transition objects
     * @returns {Promise} Promise that resolves when entire sequence completes
     */
    async play(sequence) {
        if (!Array.isArray(sequence) || sequence.length === 0) {
            console.warn("Invalid sequence:", sequence);
            return Promise.resolve();
        }

        // Stop any existing sequence
        if (this.isPlaying) {
            this.stop();
        }

        this.isPlaying = true;
        this.currentSequence = sequence;

        try {
            // Execute transitions sequentially
            for (const transition of sequence) {
                // Check if we should stop
                if (!this.isPlaying) {
                    break;
                }

                await this.executeTransition(transition);
            }
        } catch (error) {
            console.error("Error executing camera transition sequence:", error);
        } finally {
            this.isPlaying = false;
            this.currentSequence = null;
        }
    }

    /**
     * Stop the current transition sequence
     */
    stop() {
        if (!this.isPlaying) {
            return;
        }

        this.isPlaying = false;

        // Stop all camera tweens
        this.scene.tweens.killTweensOf(this.cameraManager);

        this.currentSequence = null;
    }

    /**
     * Check if a sequence is currently playing
     * @returns {boolean} True if playing, false otherwise
     */
    isPlayingSequence() {
        return this.isPlaying;
    }

    /**
     * Toggle zoom on click - zooms in to clicked point or resets to normal
     * @param {number} x - X coordinate in design space
     * @param {number} y - Y coordinate in design space
     * @param {number} zoomLevel - Zoom level when zoomed in (default: 2)
     * @param {number} duration - Transition duration in ms (default: 500)
     */
    async toggleZoomOnClick(x, y, zoomLevel = 2, duration = 500) {
        // Don't toggle if a sequence is playing or if we're already transitioning
        if (this.isPlaying || this.isTogglingZoom) {
            return;
        }

        this.isTogglingZoom = true;

        try {
            if (this.isZoomedIn) {
                // Reset to normal
                this.isZoomedIn = false;
                await this.executeReset({ duration, easing: "easeInOut" });
            } else {
                // Zoom in to clicked point
                this.isZoomedIn = true;
                await this.executeZoomTo({
                    x,
                    y,
                    zoom: zoomLevel,
                    duration,
                    easing: "easeInOut",
                });
            }
        } finally {
            this.isTogglingZoom = false;
        }
    }
}
