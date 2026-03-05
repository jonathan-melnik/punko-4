// -------------------------------------------------
// Razor - Companion on the base next to Punko; shoots at enemies via RazorShooter (MissileProjectile volleys)
// -------------------------------------------------

import { RazorShooter } from "../../projectiles/RazorShooter.js";
import { gameState } from "../../game-state.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { versionsConfig } from "../../../config/game-config.js";
import { soundManager } from "../../../managers/sound-manager.js";

const MUZZLE_OFFSET_X = 8;
const MUZZLE_OFFSET_Y = -25;
const ATTACK_BAZOOKA_CUT_MS = 1000;
const RAZOR_HIT_EFFECT_DEPTH = 2;

export class Razor {
    constructor(scene, x, y, options = {}) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.4;
        this.initialFacingRight = options.initialFacingRight ?? false;

        this.spine = this.scene.spineManager.createSpine(
            this._x,
            this._y,
            "razor-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.initialFacingRight ? -this.scale : this.scale, this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("bazooka");
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;
        this.attackToIdleTimer = null;

        const enemyManager = this.scene.enemyManager;
        this.razorShooter = new RazorShooter(this.scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
            onProjectileHit: ({ x, y }) => this.spawnMissileHitEffects(x, y),
            getProjectileOrigin: (pos, facingRight) => this.getMuzzlePosition(pos, facingRight),
            volleyCount: 2,
            getVolleyCount: () => getCardLevelConfig(CardId.Razor, gameState.getCardLevel(CardId.Razor))?.volleyCount ?? 2,
            getCooldownMs: () => getCardLevelConfig(CardId.Razor, gameState.getCardLevel(CardId.Razor))?.cooldownMs ?? 1000,
        });

        this.playAppearanceAnimationIfEnabled();
    }

    playAppearanceAnimationIfEnabled() {
        if (!versionsConfig.playCharacterAppearanceAnimation) return;
        if (!this.spine?.animationState) return;
        const durationMs = this.getAnimationDurationMs("appearance");
        if (durationMs <= 0) return;
        this.isInAppearanceAnimation = true;
        this.appearanceTimerMs = durationMs / 1.25;
        const track = this.spine.animationState.setAnimation(0, "appearance", false);
        track.timeScale = 1.25;
        this.spine.animationState.addAnimation(0, "idle", true, 0);
        setTimeout(() => soundManager.playSound("sfx/razor/appear-1"), 500)
        setTimeout(() => soundManager.playSound("sfx/razor/appear-2"), 1300)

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

    getMuzzlePosition(from, facingRight) {
        return {
            x: from.x + (facingRight ? MUZZLE_OFFSET_X : -MUZZLE_OFFSET_X),
            y: from.y + MUZZLE_OFFSET_Y,
        };
    }

    onRequestShoot({ facingRight, playAttackAnimation }) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spine.animationState) {
            if (this.attackToIdleTimer) {
                this.scene.time.removeEvent(this.attackToIdleTimer);
                this.attackToIdleTimer = null;
            }
            this.spine.animationState.setAnimation(0, "attack_bazooka", false);
            const attackDurationMs = this.getAnimationDurationMs("attack_bazooka");
            if (attackDurationMs > 0) {
                const idleDelayMs = Math.max(0, attackDurationMs - ATTACK_BAZOOKA_CUT_MS);
                this.attackToIdleTimer = this.scene.time.delayedCall(idleDelayMs, () => {
                    this.attackToIdleTimer = null;
                    if (!this.spine || this.isInAppearanceAnimation || !this.spine.animationState) return;
                    this.spine.animationState.setAnimation(0, "idle", true);
                });
            } else {
                this.spine.animationState.addAnimation(0, "idle", true, 0);
            }
            soundManager.playSound("sfx/razor/shoot-1")
        }
    }

    getPosition() {
        if (!this.spine) return { x: this._x, y: this._y };
        return { x: this.spine.x, y: this.spine.y };
    }

    spawnMissileHitEffects(x, y) {
        soundManager.playSound("sfx/razor/shoot-2", { volume: 0.5 })
        this.spawnSingleHitEffect(x, y, "normal_turn_off_effect", 0.5);
        this.spawnSingleHitEffect(x, y, "mega_effective_effect", 0.25);
    }

    spawnSingleHitEffect(x, y, animationName, scale) {
        if (!this.scene?.spineManager) return;
        const effect = this.scene.spineManager.createSpine(
            x,
            y,
            "effects-data",
            "all-atlas",
            null,
            false
        );
        if (!effect?.animationState) return;

        effect.setScale(scale);
        effect.setDepth(RAZOR_HIT_EFFECT_DEPTH);
        effect.animationState.setAnimation(0, animationName, false);

        const trackEntry = effect.animationState.getCurrent(0);
        if (trackEntry) {
            trackEntry.listener = {
                complete: () => {
                    if (effect && effect.active) effect.destroy();
                },
            };
            return;
        }

        this.scene.time.delayedCall(1000, () => {
            if (effect && effect.active) effect.destroy();
        });
    }

    update(delta) {
        this.updateAppearanceState(delta);
        this.razorShooter.update(delta, this.getPosition(), !this.isInAppearanceAnimation);
    }

    destroy() {
        if (this.razorShooter) {
            this.razorShooter.destroy();
            this.razorShooter = null;
        }
        if (this.attackToIdleTimer) {
            this.scene.time.removeEvent(this.attackToIdleTimer);
            this.attackToIdleTimer = null;
        }
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
    }
}
