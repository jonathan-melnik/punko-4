// -------------------------------------------------
// Razor - Companion on the base next to Punko; shoots at enemies via RazorShooter (MissileProjectile volleys)
// -------------------------------------------------

import { RazorShooter } from "../../projectiles/RazorShooter.js";
import { gameState } from "../../game-state.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";

const MUZZLE_OFFSET_X = 8;
const MUZZLE_OFFSET_Y = -25;

export class Razor {
    constructor(scene, x, y) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.1;

        this.spine = this.scene.spineManager.createSpine(
            this._x,
            this._y,
            "razor-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("bazooka");

        const enemyManager = this.scene.enemyManager;
        this.razorShooter = new RazorShooter(this.scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
            getProjectileOrigin: (pos, facingRight) => this.getMuzzlePosition(pos, facingRight),
            volleyCount: 2,
            getVolleyCount: () => getCardLevelConfig(CardId.Razor, gameState.getCardLevel(CardId.Razor))?.volleyCount ?? 2,
            getCooldownMs: () => getCardLevelConfig(CardId.Razor, gameState.getCardLevel(CardId.Razor))?.cooldownMs ?? 1000,
        });
    }

    getMuzzlePosition(from, facingRight) {
        return {
            x: from.x + (facingRight ? MUZZLE_OFFSET_X : -MUZZLE_OFFSET_X),
            y: from.y + MUZZLE_OFFSET_Y,
        };
    }

    onRequestShoot({ facingRight, playAttackAnimation }) {
        if (!this.spine) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spine.animationState) {
            this.spine.animationState.setAnimation(0, "attack_bazooka", false);
            this.spine.animationState.addAnimation(0, "idle", true, 0);
        }
    }

    getPosition() {
        if (!this.spine) return { x: this._x, y: this._y };
        return { x: this.spine.x, y: this.spine.y };
    }

    update(delta) {
        this.razorShooter.update(delta, this.getPosition(), true);
    }

    destroy() {
        if (this.razorShooter) {
            this.razorShooter.destroy();
            this.razorShooter = null;
        }
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
    }
}
