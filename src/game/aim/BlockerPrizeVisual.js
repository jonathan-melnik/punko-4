import { WORLD_DEPTH } from "../../config/depth-config.js";

const DEFAULT_SCALE = 0.48;
const DEFAULT_DIE_DURATION_MS = 600;
const BOOSTERS_MENU_REVEAL_DELAY_MS = 2000;
const PREFERRED_SKINS = ["Legandary", "Legendary"];

export class BlockerPrizeVisual {
    constructor(scene, {
        x,
        y,
        skeletonKey = "lootbox-data",
        atlasKey = "all-atlas",
        animationName = "walk",
        scale = DEFAULT_SCALE,
        offsetX = 0,
        offsetY = 10,
        facingRight = false,
        destroyOnDieComplete = true,
    }) {
        this.scene = scene;
        this.isFacingRight = Boolean(facingRight);
        this.isDying = false;
        this.dieCompleted = false;
        this.destroyed = false;
        this.destroyEvent = null;
        this.dieStartedAtMs = null;
        this._dieCompletionPromise = null;
        this._resolveDieCompletion = null;
        this._dieCompletionCallbacks = [];
        this.destroyOnDieComplete = destroyOnDieComplete !== false;
        const parsedScale = Number(scale);
        this.baseScale = Number.isFinite(parsedScale) ? parsedScale : DEFAULT_SCALE;
        const parsedOffsetX = Number(offsetX);
        const parsedOffsetY = Number(offsetY);
        this.offsetX = Number.isFinite(parsedOffsetX) ? parsedOffsetX : 0;
        this.offsetY = Number.isFinite(parsedOffsetY) ? parsedOffsetY : 10;
        const enemyLayer = this.scene.enemyLayer;
        this.spine = this.scene.spineManager.createSpine(
            x + this.offsetX,
            y + this.offsetY,
            skeletonKey,
            atlasKey,
            animationName,
            true,
            {
            parent: enemyLayer,
            },
        );
        this.setFacingDirection(this.isFacingRight);
        this.spine.setDepth(WORLD_DEPTH.ENEMY_LAYER + 0.1);
        this.applyPreferredSkin();
    }

    setFacingDirection(facingRight) {
        if (!this.spine) return;
        this.isFacingRight = Boolean(facingRight);
        this.spine.setScale(this.isFacingRight ? -this.baseScale : this.baseScale, this.baseScale);
    }

    applyPreferredSkin() {
        const skeleton = this.spine?.skeleton;
        if (!skeleton?.setSkinByName) return;
        for (const skinName of PREFERRED_SKINS) {
            try {
                skeleton.setSkinByName(skinName);
                return;
            } catch {
                // Keep trying fallback names.
            }
        }
    }

    playDieAndDestroy(onComplete = null) {
        if (onComplete) {
            this.onDieComplete(onComplete);
        }
        if (!this.spine || this.destroyed) return;
        if (this.isDying) return;
        this.isDying = true;
        this.dieStartedAtMs = this.getNowMs();
        const dieAnimation = this.getAvailableDieAnimation();
        const animationState = this.spine.animationState;
        let trackEntry = null;
        if (dieAnimation && animationState) {
            trackEntry = animationState.setAnimation(0, dieAnimation, false);
        }
        let completionHandled = false;
        const handleDieComplete = () => {
            if (completionHandled || this.destroyed) return;
            completionHandled = true;
            this.dieCompleted = true;
            if (this.destroyOnDieComplete) {
                this.destroy();
            }
        };
        const durationMs = this.getAnimationDurationMs(dieAnimation) || DEFAULT_DIE_DURATION_MS;
        if (trackEntry) {
            trackEntry.listener = {
                complete: handleDieComplete,
            };
            this.destroyEvent = this.scene.time.delayedCall(durationMs + 50, handleDieComplete);
        } else {
            this.destroyEvent = this.scene.time.delayedCall(durationMs, handleDieComplete);
        }
    }

    waitForDieCompletion() {
        if (this.dieCompleted || this.destroyed || !this.isDying) {
            return Promise.resolve();
        }
        if (!this._dieCompletionPromise) {
            this._dieCompletionPromise = new Promise((resolve) => {
                this._resolveDieCompletion = resolve;
            });
        }
        return this._dieCompletionPromise;
    }

    getNowMs() {
        if (typeof performance !== "undefined" && typeof performance.now === "function") {
            return performance.now();
        }
        return Date.now();
    }

    getRemainingMsUntilBoostersReveal() {
        if (this.destroyed || this.dieCompleted) {
            return 0;
        }
        if (!this.isDying || !Number.isFinite(this.dieStartedAtMs)) {
            return BOOSTERS_MENU_REVEAL_DELAY_MS;
        }
        const elapsedMs = Math.max(0, this.getNowMs() - this.dieStartedAtMs);
        return Math.max(0, BOOSTERS_MENU_REVEAL_DELAY_MS - elapsedMs);
    }

    onDieComplete(callback) {
        if (typeof callback !== "function") return;
        if (this.dieCompleted || this.destroyed) {
            callback();
            return;
        }
        this._dieCompletionCallbacks.push(callback);
    }

    flushDieCompletion() {
        const callbacks = this._dieCompletionCallbacks.splice(0);
        for (const callback of callbacks) {
            callback?.();
        }
        this._resolveDieCompletion?.();
        this._resolveDieCompletion = null;
    }

    getAvailableDieAnimation() {
        if (this.getAnimationDurationMs("opening_reward_good") > 0) return "opening_reward_good";
        if (this.getAnimationDurationMs("die_normal") > 0) return "die_normal";
        if (this.getAnimationDurationMs("die") > 0) return "die";
        return null;
    }

    getAnimationDurationMs(animationName) {
        if (!animationName) return 0;
        const animation = this.spine?.skeleton?.data?.findAnimation?.(animationName);
        if (!animation) return 0;
        return Math.max(0, animation.duration * 1000);
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        if (this.destroyEvent) {
            this.destroyEvent.remove(false);
            this.destroyEvent = null;
        }
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
        this.flushDieCompletion();
    }
}
