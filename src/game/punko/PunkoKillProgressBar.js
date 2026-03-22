import Phaser from "phaser";
import { eventBus, events } from "../events/eventBus.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";

const KILL_PROGRESS_KILLS_PER_LEVEL = [1, 5, 10, 15, 20, 25];
const KILL_PROGRESS_SEGMENTS = 100;
const KILL_PROGRESS_RADIUS = 62;
const KILL_PROGRESS_CENTER_OFFSET_Y = -20;
const KILL_PROGRESS_START_ANGLE = Phaser.Math.DegToRad(-135);
const KILL_PROGRESS_END_ANGLE = Phaser.Math.DegToRad(-45);
const KILL_PROGRESS_SEGMENT_SCALE = 0.25;
const KILL_PROGRESS_EMPTY_COLOR = 0x143f65;
const KILL_PROGRESS_FULL_COLOR = 0x53f6ff;

export class PunkoKillProgressBar {
    constructor(scene, centerX, centerY) {
        this.scene = scene;
        this.killProgress = 0;
        this.progressLevel = 0;
        this.emptySegments = [];
        this.fullSegments = [];
        this.displayedFilledSegments = 0;
        this.fillTween = null;
        this.fillAnimState = null;
        this.awaitingResetOnMenuClose = false;

        this.createSegments(centerX, centerY + KILL_PROGRESS_CENTER_OFFSET_Y);
        this.setKillProgress(0, { animate: false });
    }

    updatePosition(centerX, centerY) {
        const adjustedY = centerY + KILL_PROGRESS_CENTER_OFFSET_Y;
        const angleSpan = KILL_PROGRESS_END_ANGLE - KILL_PROGRESS_START_ANGLE;

        for (let i = 0; i < KILL_PROGRESS_SEGMENTS; i++) {
            const t = i / (KILL_PROGRESS_SEGMENTS - 1);
            const angle = KILL_PROGRESS_START_ANGLE + (angleSpan * t);
            const x = centerX + Math.cos(angle) * KILL_PROGRESS_RADIUS;
            const y = adjustedY + Math.sin(angle) * KILL_PROGRESS_RADIUS;

            this.emptySegments[i]?.setPosition(x, y);
            this.fullSegments[i]?.setPosition(x, y);
        }
    }

    getKillsRequiredForCurrentLevel() {
        const lastIndex = KILL_PROGRESS_KILLS_PER_LEVEL.length - 1;
        const levelIndex = Math.min(this.progressLevel, lastIndex);
        return KILL_PROGRESS_KILLS_PER_LEVEL[levelIndex];
    }

    createSegments(centerX, centerY) {
        const circleFrame = this.scene.assets.findAtlasFrame("white-circle.png");
        if (!circleFrame) {
            console.warn("[Punko] Progress bar frame not found: white-circle.png");
            return;
        }

        const angleSpan = KILL_PROGRESS_END_ANGLE - KILL_PROGRESS_START_ANGLE;

        for (let i = 0; i < KILL_PROGRESS_SEGMENTS; i++) {
            const t = i / (KILL_PROGRESS_SEGMENTS - 1);
            const angle = KILL_PROGRESS_START_ANGLE + (angleSpan * t);
            const x = centerX + Math.cos(angle) * KILL_PROGRESS_RADIUS;
            const y = centerY + Math.sin(angle) * KILL_PROGRESS_RADIUS;

            const emptySegment = this.scene.add.image(x, y, circleFrame.atlasKey, circleFrame.frameName);
            emptySegment.setScale(KILL_PROGRESS_SEGMENT_SCALE);
            emptySegment.setTint(KILL_PROGRESS_EMPTY_COLOR);
            emptySegment.setDepth(WORLD_DEPTH.PUNKO_KILL_PROGRESS);
            eventBus.emit(events.gameObject.created, emptySegment, false);
            this.emptySegments.push(emptySegment);

            const fullSegment = this.scene.add.image(x, y, circleFrame.atlasKey, circleFrame.frameName);
            fullSegment.setScale(KILL_PROGRESS_SEGMENT_SCALE);
            fullSegment.setTint(KILL_PROGRESS_FULL_COLOR);
            fullSegment.setDepth(WORLD_DEPTH.PUNKO_KILL_PROGRESS + 0.01);
            fullSegment.setVisible(false);
            eventBus.emit(events.gameObject.created, fullSegment, false);
            this.fullSegments.push(fullSegment);
        }
    }

    applyFilledSegments(filledSegmentsCount) {
        this.displayedFilledSegments = Phaser.Math.Clamp(filledSegmentsCount, 0, KILL_PROGRESS_SEGMENTS);
        for (let i = 0; i < this.fullSegments.length; i++) {
            this.fullSegments[i].setVisible(i < this.displayedFilledSegments);
        }
    }

    animateToFilledSegments(targetFilledSegments) {
        const startValue = this.displayedFilledSegments;
        if (startValue === targetFilledSegments) {
            this.applyFilledSegments(targetFilledSegments);
            return;
        }

        if (this.fillTween) {
            this.fillTween.remove();
            this.fillTween = null;
        }

        this.fillAnimState = { value: startValue };
        const segmentDelta = Math.abs(targetFilledSegments - startValue);
        const duration = Phaser.Math.Clamp(segmentDelta * 6, 80, 260);

        this.fillTween = this.scene.tweens.add({
            targets: this.fillAnimState,
            value: targetFilledSegments,
            duration,
            ease: "Linear",
            onUpdate: () => {
                const current = Math.round(this.fillAnimState.value);
                if (current !== this.displayedFilledSegments) {
                    this.applyFilledSegments(current);
                }
            },
            onComplete: () => {
                this.applyFilledSegments(targetFilledSegments);
                this.fillTween = null;
                this.fillAnimState = null;
            },
        });
    }

    setKillProgress(progressValue, { animate = true } = {}) {
        const killsRequired = this.getKillsRequiredForCurrentLevel();
        this.killProgress = Phaser.Math.Clamp(progressValue, 0, killsRequired);
        const fillRatio = killsRequired > 0 ? this.killProgress / killsRequired : 0;
        const filledSegmentsCount = Math.round(fillRatio * KILL_PROGRESS_SEGMENTS);
        const shouldAnimate = animate && filledSegmentsCount >= this.displayedFilledSegments;
        if (shouldAnimate) {
            this.animateToFilledSegments(filledSegmentsCount);
            return;
        }
        this.applyFilledSegments(filledSegmentsCount);
    }

    onZombieKilled() {
        if (this.awaitingResetOnMenuClose) {
            return false;
        }

        const killsRequired = this.getKillsRequiredForCurrentLevel();
        const nextValue = this.killProgress + 1;
        if (nextValue >= killsRequired) {
            this.setKillProgress(killsRequired);
            this.awaitingResetOnMenuClose = true;
            this.progressLevel += 1;
            return true;
        }
        this.setKillProgress(nextValue);
        return false;
    }

    onBoostersMenuClosed() {
        if (!this.awaitingResetOnMenuClose) {
            return;
        }
        this.awaitingResetOnMenuClose = false;
        this.setKillProgress(0, { animate: false });
    }

    getProgressLevel() {
        return Math.max(0, this.progressLevel);
    }

    destroy() {
        if (this.fillTween) {
            this.fillTween.remove();
            this.fillTween = null;
        }
        this.fillAnimState = null;
        this.emptySegments.forEach(segment => segment?.destroy());
        this.fullSegments.forEach(segment => segment?.destroy());
        this.emptySegments = [];
        this.fullSegments = [];
    }
}
