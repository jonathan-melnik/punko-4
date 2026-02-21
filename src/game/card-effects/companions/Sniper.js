// -------------------------------------------------
// Sniper - Companion on the base next to Punko; shoots at enemies via CollisionShooter
// -------------------------------------------------

import { CollisionShooter } from "../../punko/CollisionShooter.js";
import { TargetedShooter } from "../../punko/TargetedShooter";

export class Sniper {
    constructor(scene, x, y) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.6;

        this.spine = this.scene.spineManager.createSpine(
            this._x,
            this._y,
            "sniper-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("base");

        const enemyManager = this.scene.enemyManager;
        this.shooter = new TargetedShooter(this.scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
        });
    }

    onRequestShoot({ facingRight, playAttackAnimation }) {
        if (!this.spine) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spine.animationState) {
            this.spine.animationState.setAnimation(0, "attack", false);
            this.spine.animationState.addAnimation(0, "idle", true, 0);
        }
    }

    getPosition() {
        if (!this.spine) return { x: this._x, y: this._y };
        return { x: this.spine.x, y: this.spine.y };
    }

    update(delta) {
        this.shooter.update(delta, this.getPosition(), true);
    }

    destroy() {
        if (this.shooter) {
            this.shooter.destroy();
            this.shooter = null;
        }
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
    }
}
