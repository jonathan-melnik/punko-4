// -------------------------------------------------
// Punko - Player character that shoots at zombies (TargetedShooter).
// -------------------------------------------------

import Phaser from "phaser";
import { TargetedShooter } from "../projectiles/TargetedShooter.js";
import { gameState } from "../game-state.js";
import { CardId, getCardLevelConfig } from "../../config/card-data.js";
import { versionsConfig } from "../../config/game-config.js";
import { eventBus, events } from "../eventBus.js";

const KILL_PROGRESS_MAX = 10;
const KILL_PROGRESS_SEGMENTS = 100;
const KILL_PROGRESS_RADIUS = 62;
const KILL_PROGRESS_CENTER_OFFSET_Y = -20;
const KILL_PROGRESS_START_ANGLE = Phaser.Math.DegToRad(-135);
const KILL_PROGRESS_END_ANGLE = Phaser.Math.DegToRad(-45);
const KILL_PROGRESS_SEGMENT_SCALE = 0.25;
const KILL_PROGRESS_DEPTH = 14;
const KILL_PROGRESS_EMPTY_COLOR = 0x143f65;
const KILL_PROGRESS_FULL_COLOR = 0x53f6ff;

export class Punko {
    constructor(scene, enemyManager) {
        this.scale = 0.4;
        // Position in design coordinates (180, 537)
        const punkoX = 180;
        const punkoY = 537;

        this.scene = scene;
        this.enemyManager = enemyManager;

        this.spine = scene.spineManager.createSpine(punkoX, punkoY, "punko-data", "all-atlas", "idle", true);
        this.spine.setScale(this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("normal");

        this.shootingEnabled = true;
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;
        this.isDead = false;
        this.killProgress = 0;
        this.killProgressSegmentsEmpty = [];
        this.killProgressSegmentsFull = [];

        this.punkoShooter = new TargetedShooter(scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
            getCooldownMs: () => getCardLevelConfig(CardId.Punko, gameState.getCardLevel(CardId.Punko))?.cooldownMs ?? 1000,
        });

        this.createKillProgressBar();
        this.playAppearanceAnimationIfEnabled();
    }

    createKillProgressBar() {
        const circleFrame = this.scene.assets.findAtlasFrame("white-circle.png");
        if (!circleFrame) {
            console.warn("[Punko] Progress bar frame not found: white-circle.png");
            return;
        }

        const centerX = this.spine.x;
        const centerY = this.spine.y + KILL_PROGRESS_CENTER_OFFSET_Y;
        const angleSpan = KILL_PROGRESS_END_ANGLE - KILL_PROGRESS_START_ANGLE;

        for (let i = 0; i < KILL_PROGRESS_SEGMENTS; i++) {
            const t = i / (KILL_PROGRESS_SEGMENTS - 1);
            const angle = KILL_PROGRESS_START_ANGLE + (angleSpan * t);
            const x = centerX + Math.cos(angle) * KILL_PROGRESS_RADIUS;
            const y = centerY + Math.sin(angle) * KILL_PROGRESS_RADIUS;

            const emptySegment = this.scene.add.image(x, y, circleFrame.atlasKey, circleFrame.frameName);
            emptySegment.setScale(KILL_PROGRESS_SEGMENT_SCALE);
            emptySegment.setTint(KILL_PROGRESS_EMPTY_COLOR);
            emptySegment.setDepth(KILL_PROGRESS_DEPTH);
            eventBus.emit(events.gameObject.created, emptySegment, false);
            this.killProgressSegmentsEmpty.push(emptySegment);

            const fullSegment = this.scene.add.image(x, y, circleFrame.atlasKey, circleFrame.frameName);
            fullSegment.setScale(KILL_PROGRESS_SEGMENT_SCALE);
            fullSegment.setTint(KILL_PROGRESS_FULL_COLOR);
            fullSegment.setDepth(KILL_PROGRESS_DEPTH + 0.01);
            fullSegment.setVisible(false);
            eventBus.emit(events.gameObject.created, fullSegment, false);
            this.killProgressSegmentsFull.push(fullSegment);
        }
    }

    setKillProgress(progressValue) {
        this.killProgress = Phaser.Math.Clamp(progressValue, 0, KILL_PROGRESS_MAX);
        const fillRatio = this.killProgress / KILL_PROGRESS_MAX;
        const filledSegmentsCount = Math.round(fillRatio * KILL_PROGRESS_SEGMENTS);

        for (let i = 0; i < this.killProgressSegmentsFull.length; i++) {
            this.killProgressSegmentsFull[i].setVisible(i < filledSegmentsCount);
        }
    }

    onZombieKilled() {
        const nextValue = this.killProgress + 1;
        if (nextValue >= KILL_PROGRESS_MAX) {
            this.setKillProgress(0);
            return;
        }
        this.setKillProgress(nextValue);
    }

    playAppearanceAnimationIfEnabled() {
        if (!versionsConfig.playPunkoAppearanceAnimation) return;
        if (!this.spine?.animationState) return;
        const durationMs = this.getAnimationDurationMs("appearance");
        if (durationMs <= 0) return;
        this.isInAppearanceAnimation = true;
        this.appearanceTimerMs = durationMs;
        this.spine.animationState.setAnimation(0, "appearance", false);
        this.spine.animationState.addAnimation(0, "idle", true, 0);
    }

    getAnimationDurationMs(animationName) {
        const animation = this.spine?.skeleton?.data?.findAnimation?.(animationName);
        if (!animation) return 0;
        return Math.max(0, animation.duration * 1000);
    }

    updateAppearanceState(delta) {
        if (!this.isInAppearanceAnimation) return;
        this.appearanceTimerMs -= delta;
        if (this.appearanceTimerMs > 0) return;
        this.appearanceTimerMs = 0;
        this.isInAppearanceAnimation = false;
    }

    /**
     * Called by shooters when they want to fire: set facing and play attack animation.
     */
    onRequestShoot({ facingRight, playAttackAnimation }) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spine.animationState) {
            const attackName = "attack_crystal_staff";
            this.spine.animationState.setAnimation(0, attackName, false);
            this.spine.animationState.addAnimation(0, "idle", true, 0);
        }
    }

    getPosition() {
        if (!this.spine) return { x: 0, y: 0 };
        return { x: this.spine.x, y: this.spine.y };
    }

    playDieAnimation() {
        this.shootingEnabled = false;
        if (this.spine?.animationState) {
            this.spine.animationState.setAnimation(0, "die", false);
        }
    }

    playDamagedAnimation() {
        if (!this.spine?.animationState || this.isDead || this.isInAppearanceAnimation) return;
        this.spine.animationState.setAnimation(0, "damaged", false);
        this.spine.animationState.addAnimation(0, "idle", true, 0);
    }

    playLevelUpAnimation() {
        if (!this.spine?.animationState || this.isDead || this.isInAppearanceAnimation) return;
        this.spine.animationState.setAnimation(0, "level_up", false);
        this.spine.animationState.addAnimation(0, "idle", true, 0);
    }

    update(delta) {
        if (this.isDead) {
            return;
        }
        this.updateAppearanceState(delta);
        const punkoPosition = this.getPosition();
        this.punkoShooter.update(delta, punkoPosition, this.shootingEnabled && !this.isInAppearanceAnimation);
    }

    destroy() {
        this.punkoShooter.destroy();
        this.killProgressSegmentsEmpty.forEach(segment => segment?.destroy());
        this.killProgressSegmentsFull.forEach(segment => segment?.destroy());
        this.killProgressSegmentsEmpty = [];
        this.killProgressSegmentsFull = [];
    }
}
