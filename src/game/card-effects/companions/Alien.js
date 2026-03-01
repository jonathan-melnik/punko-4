// -------------------------------------------------
// Alien - Companion on the base next to Punko; lock-in 3s then piercing shot, red line while locking.
// -------------------------------------------------

import { AlienChainShooter } from "../../projectiles/AlienChainShooter.js";
import { eventBus, events } from "../../eventBus.js";
import { gameState } from "../../game-state.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { versionsConfig } from "../../../config/game-config.js";

const LINE_WIDTH = 2;
const LINE_COLOR = 0xff0000;
const MUZZLE_OFFSET_X = 5;
const MUZZLE_OFFSET_Y = -20;
const TARGET_OFFSET_Y = -10;
const ARC_CONTROL_BASE_OFFSET_Y = 20;
const ARC_CONTROL_SCALE_BY_DISTANCE = 0.15;
const ARC_SEGMENTS = 16;

export class Alien {
    constructor(scene, x, y) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.1;

        this.lineGraphics = this.scene.add.graphics();
        this.lineGraphics.setDepth(12);
        eventBus.emit(events.gameObject.created, this.lineGraphics, false);

        this.spine = this.scene.spineManager.createSpine(
            this._x,
            this._y,
            "alien-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("laser_gun");
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;

        const enemyManager = this.scene.enemyManager;
        this.shooter = new AlienChainShooter(this.scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
            onAimStateChange: aiming => this.onAimStateChange(aiming),
            onAimUpdate: aimData => this.onAimUpdate(aimData),
            onClearLockLine: () => this.clearLockLine(),
            getIdleDurationMs: () => getCardLevelConfig(CardId.Alien, gameState.getCardLevel(CardId.Alien))?.idleDurationMs ?? 2000,
            getLockDurationMs: () => 3000,
            getExtraTargetCount: () => getCardLevelConfig(CardId.Alien, gameState.getCardLevel(CardId.Alien))?.extraTargets ?? 0,
        });

        this.playAppearanceAnimationIfEnabled();
    }

    playAppearanceAnimationIfEnabled() {
        if (!versionsConfig.playCharacterAppearanceAnimation) return;
        if (!this.spine?.animationState) return;
        const durationMs = this.getAnimationDurationMs("appearance");
        if (durationMs <= 0) return;
        this.isInAppearanceAnimation = true;
        this.appearanceTimerMs = durationMs - 3000;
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

    drawLockLine(facingRight, from, primary, extras = []) {
        if (!this.lineGraphics) return;
        this.lineGraphics.clear();
        this.lineGraphics.lineStyle(LINE_WIDTH, LINE_COLOR, 1);

        const muzzle = this.getMuzzlePosition(from, facingRight);
        const primaryPoint = { x: primary.x, y: primary.y + TARGET_OFFSET_Y };
        const control = this.getArcControlPoint(muzzle, primaryPoint);

        this.lineGraphics.beginPath();
        this.lineGraphics.moveTo(muzzle.x, muzzle.y);
        this.drawQuadraticArc(muzzle, control, primaryPoint);

        for (const extra of extras) {
            const extraPoint = { x: extra.x, y: extra.y + TARGET_OFFSET_Y };
            this.lineGraphics.moveTo(primaryPoint.x, primaryPoint.y);
            this.lineGraphics.lineTo(extraPoint.x, extraPoint.y);
        }

        this.lineGraphics.strokePath();
    }

    drawQuadraticArc(start, control, end) {
        for (let i = 1; i <= ARC_SEGMENTS; i++) {
            const t = i / ARC_SEGMENTS;
            const inv = 1 - t;
            const x = (inv * inv * start.x) + (2 * inv * t * control.x) + (t * t * end.x);
            const y = (inv * inv * start.y) + (2 * inv * t * control.y) + (t * t * end.y);
            this.lineGraphics.lineTo(x, y);
        }
    }

    getArcControlPoint(start, end) {
        const midX = (start.x + end.x) * 0.5;
        const midY = (start.y + end.y) * 0.5;
        const distance = Math.hypot(end.x - start.x, end.y - start.y);
        const lift = ARC_CONTROL_BASE_OFFSET_Y + (distance * ARC_CONTROL_SCALE_BY_DISTANCE);
        return { x: midX, y: midY - lift };
    }

    clearLockLine() {
        if (this.lineGraphics) this.lineGraphics.clear();
    }

    onRequestShoot({ facingRight, playAttackAnimation }) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spine.animationState) {
            this.spine.animationState.setAnimation(0, "attack_laser_gun_2", false);
            this.spine.animationState.addAnimation(0, "idle", true, 0);
        }
    }

    onAimStateChange(aiming) {
        if (!this.spine?.animationState || this.isInAppearanceAnimation) return;
        this.spine.animationState.setAnimation(0, aiming ? "attack_laser_gun_1" : "idle", aiming);
    }

    onAimUpdate(aimData) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const { facingRight, from, primary, extras } = aimData;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        this.drawLockLine(facingRight, from, primary, extras);
    }

    getMuzzlePosition(from, facingRight) {
        return {
            x: from.x + (facingRight ? MUZZLE_OFFSET_X : -MUZZLE_OFFSET_X),
            y: from.y + MUZZLE_OFFSET_Y,
        };
    }

    getPosition() {
        if (!this.spine) return { x: this._x, y: this._y };
        return { x: this.spine.x, y: this.spine.y };
    }

    update(delta) {
        this.updateAppearanceState(delta);
        this.shooter.update(delta, this.getPosition(), !this.isInAppearanceAnimation);
    }

    destroy() {
        if (this.shooter) {
            this.shooter.destroy();
            this.shooter = null;
        }
        this.clearLockLine();
        if (this.lineGraphics) {
            this.lineGraphics.destroy();
            this.lineGraphics = null;
        }
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
    }
}
