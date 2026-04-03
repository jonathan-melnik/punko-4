import { WORLD_DEPTH } from "../../config/depth-config.js";

const ZOMBIE_TYPE_CONFIG = {
    M: { skeletonKey: "male-zombie-creep-data", scale: 0.45 },
    F: { skeletonKey: "female-zombie-creep-data", scale: 0.45 },
    B: { skeletonKey: "buckethead-zombie-data", scale: 0.45 },
    C: { skeletonKey: "conehead-zombie-unit-data", scale: 0.45, skinName: "Hat" },
    D: { skeletonKey: "zombie-dog-data", scale: 0.45 },
    E: { skeletonKey: "butcher-zombie-boss-data", scale: 0.45 },
};

const DEFAULT_DIE_DURATION_MS = 600;

export class BlockerZombieVisual {
    constructor(scene, { x, y, type, facingRight = false }) {
        this.scene = scene;
        this.type = type;
        this.isFacingRight = Boolean(facingRight);
        this.isDying = false;
        this.destroyed = false;
        this.destroyEvent = null;
        const config = ZOMBIE_TYPE_CONFIG[type] ?? ZOMBIE_TYPE_CONFIG.M;
        this.baseScale = config.scale;
        this.skinName = config.skinName ?? "color";
        const enemyLayer = this.scene.enemyLayer;
        this.spine = this.scene.spineManager.createSpine(x, y, config.skeletonKey, "all-atlas", "walk", true, {
            parent: enemyLayer,
        });
        this.setFacingDirection(this.isFacingRight);
        this.applyDefaultSkin();
    }

    applyDefaultSkin() {
        const skeleton = this.spine?.skeleton;
        if (!skeleton?.setSkinByName) return;
        try {
            skeleton.setSkinByName(this.skinName);
        } catch {
            // Some enemy rigs may not expose the configured skin; keep their default skin.
        }
    }

    setFacingDirection(facingRight) {
        if (!this.spine) return;
        this.isFacingRight = Boolean(facingRight);
        this.spine.setScale(this.isFacingRight ? -this.baseScale : this.baseScale, this.baseScale);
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
