// -------------------------------------------------
// TimeMeter - Time meter with countdown display
// -------------------------------------------------


export class TimeMeter {
    constructor(scene, x, y, baseDepth = 10, initialSeconds = 240) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.baseDepth = baseDepth;
        this.timeRemainingSeconds = initialSeconds;
        this.timeMeterText = null;
        this.timeCountdownEvent = null;
    }

    create() {
        this.timeMeterText = this.scene.textManager.addText({
            text: "4:00",
            x: this.x,
            y: this.y,
            fontSize: "22px",
            fill: "#ffffff",
            fontFamily: "'Lilita One', Arial, sans-serif",
            align: "center",
            origin: { x: 0.5, y: 0.5 },
            depth: this.baseDepth,
            isUI: true,
        });
        // Ensure text matches initial seconds
        this.updateTimeText();

        // Start countdown ticking every second
        this.timeCountdownEvent = this.scene.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => {
                if (this.timeRemainingSeconds > 0) {
                    this.timeRemainingSeconds -= 1;
                    this.updateTimeText();
                    if (this.timeRemainingSeconds <= 0 && this.timeCountdownEvent) {
                        this.timeCountdownEvent.remove();
                        this.timeCountdownEvent = null;
                    }
                }
            },
        });
    }

    /**
     * Update the time text display
     */
    updateTimeText() {
        const minutes = Math.floor(this.timeRemainingSeconds / 60);
        const seconds = this.timeRemainingSeconds % 60;
        const formatted = `${minutes}:${String(seconds).padStart(2, "0")}`;
        if (this.timeMeterText) {
            this.timeMeterText.setText(formatted);
        }
    }

    /**
     * Set the remaining time in seconds
     * @param {number} seconds - The remaining time in seconds
     */
    setTime(seconds) {
        this.timeRemainingSeconds = seconds;
        this.updateTimeText();
    }

    /**
     * Stop the countdown timer
     */
    stop() {
        if (this.timeCountdownEvent) {
            this.timeCountdownEvent.remove();
            this.timeCountdownEvent = null;
        }
    }

    /**
     * Destroy the time meter
     */
    destroy() {
        this.stop();
        if (this.timeMeterText) {
            this.timeMeterText.destroy();
            this.timeMeterText = null;
        }
    }
}

