import { WORLD_DEPTH } from "../../config/depth-config.js";

const DEFAULT_SCALE = 0.12;
const DEFAULT_DIE_DURATION_MS = 600;
const PREFERRED_SKINS = ["Legandary", "Legendary"];

export class BlockerPrizeVisual {
    constructor(scene, { x, y, skeletonKey = "lootbox-data", atlasKey = "lootbox-atlas", facingRight = false }) {
        this.scene = scene;
        this.isFacingRight = Boolean(facingRight);
        this.isDying = false;
        this.destroyed = false;
        this.destroyEvent = null;
        this.baseScale = DEFAULT_SCALE;
        const enemyLayer = this.scene.enemyLayer;
        this.spine = this.scene.spineManager.createSpine(x, y + 10, skeletonKey, atlasKey, "walk", true, {
            parent: enemyLayer,
        });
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
        if (!this.spine || this.isDying || this.destroyed) return;
        this.isDying = true;
        const dieAnimation = this.getAvailableDieAnimation();
        if (dieAnimation && this.spine.animationState) {
            this.spine.animationState.setAnimation(0, dieAnimation, false);
        }
        const durationMs = this.getAnimationDurationMs(dieAnimation) || DEFAULT_DIE_DURATION_MS;
        this.destroyEvent = this.scene.time.delayedCall(durationMs, () => {
            this.destroy();
            onComplete?.();
        });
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
    }
}
