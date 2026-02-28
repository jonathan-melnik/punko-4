// -------------------------------------------------
// MagicShield - Shield at base center; blocks base damage, has health, plays active then idle
// -------------------------------------------------

import { screenUtils } from "../../../utils/screen-utils.js";
import { gameConfig } from "../../../config/game-config.js";

const SHIELD_HEALTH_DEFAULT = 1000;
const SHIELD_DEPTH = 12;
const SHIELD_HIT_EFFECT_DEPTH = SHIELD_DEPTH + 1;

export class MagicShield {
    constructor(scene, y, health = SHIELD_HEALTH_DEFAULT) {
        this.scene = scene;
        this.health = health;
        this.destroyed = false;

        const x = screenUtils.getDesignCenterX();

        this.spine = this.scene.spineManager.createSpine(
            x,
            y,
            "magic-shield-data",
            "all-atlas",
            null,
            false
        );
        this.spine.setScale(0.8);
        this.spine.setDepth(SHIELD_DEPTH);
        this.spine.animationState.setAnimation(0, "active", false);
        this.spine.animationState.addAnimation(0, "idle", true, 0);
    }

    takeDamage(amount, hitX = null, hitY = null) {
        if (this.destroyed || !this.spine) {
            return;
        }
        if (Math.random() < 0.5) {
            this.showHitEffect(hitX, hitY);
        }
        this.health = Math.max(0, this.health - amount);
        if (this.health <= 0) {
            this.destroy();
        }
    }

    showHitEffect(hitX = null, hitY = null) {
        if (this.destroyed || !this.scene?.spineManager) {
            return;
        }

        const x = hitX ?? this.spine.x;
        const y = hitY ?? this.spine.y;
        const effect = this.scene.spineManager.createSpine(
            x,
            y,
            "effects-data",
            "all-atlas",
            null,
            false
        );
        effect.setScale(0.5);
        effect.setDepth(SHIELD_HIT_EFFECT_DEPTH);
        effect.animationState.setAnimation(0, "mini_effective_effect", false);

        const trackEntry = effect.animationState.getCurrent(0);
        if (trackEntry) {
            trackEntry.listener = {
                complete: () => {
                    if (effect && effect.active) {
                        effect.destroy();
                    }
                },
            };
        } else {
            this.scene.time.delayedCall(1000, () => {
                if (effect && effect.active) {
                    effect.destroy();
                }
            });
        }
    }

    destroy() {
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
        this.destroyed = true;
    }

    isActive() {
        return !this.destroyed && this.spine != null;
    }
}
