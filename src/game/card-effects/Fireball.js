// -------------------------------------------------
// Fireball - Upward-moving card projectile spawned from random X.
// -------------------------------------------------

import { ProjectileMovementStraightDirection } from "../projectile-movement/ProjectileMovementStraightDirection.js";
import { versionsConfig } from "../../config/game-config.js";

const STAR_TO_SKIN = {
    1: "Mini",
    2: "Normal",
    3: "Mega",
};

export class Fireball {
    constructor(scene, startX, startY, starCount = 1) {
        this.scene = scene;
        this.x = startX;
        this.y = startY;
        this.startX = startX;
        this.startY = startY;
        this.starCount = Math.max(1, Math.min(3, starCount));
        this.spine = null;
        this.isActive = true;
        this.hitRadius = (versionsConfig.values?.punko?.hitRadius ?? 8) * 2;
        this.enemyHitRadius = versionsConfig.values?.enemies?.hitRadius ?? 0;

        this.movement = new ProjectileMovementStraightDirection(this, {
            directionX: 0,
            directionY: -1,
            speed: 450,
        });
    }

    create() {
        this.spine = this.scene.spineManager.createSpine(
            this.startX,
            this.startY,
            "fireball-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(1);
        this.spine.setDepth(11);
        this.spine.skeleton.setSkinByName(STAR_TO_SKIN[this.starCount] ?? "Mini");
        this.movement.setup();
    }

    syncSpritePosition() {
        if (this.spine) {
            this.spine.setPosition(this.x, this.y);
        }
    }

    update(delta) {
        if (!this.isActive || !this.spine) return;
        this.movement.update(delta);
        this.applyEnemyDamage();
        if (this.movement.isComplete()) {
            this.destroy();
        }
    }

    applyEnemyDamage() {
        const enemies = this.scene.enemyManager?.getEnemies?.() ?? [];
        for (const enemy of enemies) {
            if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) continue;
            const dx = enemy.spine.x - this.x;
            const dy = enemy.spine.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance <= this.hitRadius + this.enemyHitRadius) {
                if (typeof enemy.dieFromFire === "function") {
                    enemy.dieFromFire();
                } else {
                    enemy.onHit(999999);
                }
                this.destroy();
                break;
            }
        }
    }

    destroy() {
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
        this.isActive = false;
    }

    shouldRemove() {
        return !this.isActive;
    }
}
