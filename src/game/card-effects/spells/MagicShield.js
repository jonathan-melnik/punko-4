// -------------------------------------------------
// MagicShield - Shield at base center; blocks base damage, has health, plays active then idle
// -------------------------------------------------

import { screenUtils } from "../../../utils/screen-utils.js";
import { gameConfig } from "../../../config/game-config.js";

const SHIELD_HEALTH_DEFAULT = 1000;
const SHIELD_DEPTH = 12;

export class MagicShield {
    constructor(scene, health = SHIELD_HEALTH_DEFAULT) {
        this.scene = scene;
        this.health = health;
        this.destroyed = false;

        const x = screenUtils.getDesignCenterX();
        const y = 530;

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

    takeDamage(amount) {
        if (this.destroyed || !this.spine) {
            return;
        }
        this.health = Math.max(0, this.health - amount);
        if (this.health <= 0) {
            this.destroy();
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
