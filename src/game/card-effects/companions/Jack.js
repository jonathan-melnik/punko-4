// -------------------------------------------------
// Jack - Companion on the base next to Punko; lock-in 3s then piercing shot, red line while locking.
// -------------------------------------------------

import { SniperShooter } from "../../projectiles/SniperShooter.js";
import { eventBus, events } from "../../eventBus.js";
import { gameState } from "../../game-state.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { versionsConfig } from "../../../config/game-config.js";

const LINE_WIDTH = 2;
const LINE_COLOR = 0xff0000;
const MUZZLE_OFFSET_X = 5;
const MUZZLE_OFFSET_Y = -20;
const TARGET_OFFSET_Y = -10;

export class Jack {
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
            "jack-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("shotgun");
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;

        const enemyManager = this.scene.enemyManager;
        this.shooter = new SniperShooter(this.scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
            onAimStateChange: aiming => this.onAimStateChange(aiming),
            onAimUpdate: (facingRight, from, to) => this.onAimUpdate(facingRight, from, to),
            onClearLockLine: () => this.clearLockLine(),
            getMuzzlePosition: (from, facingRight) => this.getMuzzlePosition(from, facingRight),
            getIdleDurationMs: () => getCardLevelConfig(CardId.Jack, gameState.getCardLevel(CardId.Jack))?.idleDurationMs ?? 2000,
            getLockDurationMs: () => getCardLevelConfig(CardId.Jack, gameState.getCardLevel(CardId.Jack))?.lockDurationMs ?? 3000,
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

    drawLockLine(facingRight, from, to) {
        if (!this.lineGraphics) return;
        this.lineGraphics.clear();
        this.lineGraphics.lineStyle(LINE_WIDTH, LINE_COLOR, 1);
        this.lineGraphics.beginPath();
        const muzzle = this.getMuzzlePosition(from, facingRight);
        this.lineGraphics.moveTo(muzzle.x, muzzle.y);
        this.lineGraphics.lineTo(to.x, to.y + TARGET_OFFSET_Y);
        this.lineGraphics.strokePath();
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
        this.spine.skeleton.setSkinByName(aiming ? "default" : "shotgun");
    }

    onAimUpdate(facingRight, from, to) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        this.drawLockLine(facingRight, from, to);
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
