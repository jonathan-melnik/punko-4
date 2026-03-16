// -------------------------------------------------
// Volley Of Arrows - Area strike that deals configurable damage.
// -------------------------------------------------

import { WORLD_DEPTH } from "../../config/depth-config.js";
import { CardId } from "../../config/card-data.js";
import { getSpellDamageByLevel } from "../../config/damage-config.js";
import { soundManager } from "../../managers/sound-manager.js";

const DEFAULT_STRIKE_RADIUS = 30;
const DEFAULT_VOLLEY_DAMAGE = getSpellDamageByLevel(CardId.VolleyOfArrows, 1);
const IMPACT_DELAY_MS = 1000;
const DEFAULT_LIFETIME_MS = 1900;
const NORMAL_DEATH_CAUSE = "normal";
const NORMAL_DEATH_ANIMATION = "die_normal";
const STAR_TO_SKIN = {
    2: "mini",
    3: "normal",
    4: "mega",
};

export class VolleyOfArrows {
    constructor(scene, x, y, options = {}) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.starCount = Math.max(1, Math.min(4, options.starCount ?? 1));
        this.radius = Math.max(1, options.radius ?? DEFAULT_STRIKE_RADIUS);
        this.damage = Math.max(1, options.damage ?? DEFAULT_VOLLEY_DAMAGE);
        this.impactDelayMs = Math.max(0, options.impactDelayMs ?? IMPACT_DELAY_MS);
        this.lifetimeMs = Math.max(this.impactDelayMs + 200, options.lifetimeMs ?? DEFAULT_LIFETIME_MS);
        this.skinName = options.skinName ?? STAR_TO_SKIN[this.starCount] ?? "mini";
        this.spine = null;
        this.isActive = true;
    }

    create() {
        const scale = 0.7;
        const offsetY = 900 * scale;
        this.spine = this.scene.spineManager.createSpine(
            this.x,
            this.y + offsetY,
            "volley-of-arrows-data",
            "all-atlas",
            "active",
            false
        );
        this.spine.setDepth(WORLD_DEPTH.VOLLEY_OF_ARROWS);
        this.spine.setScale(scale);
        if (this.spine?.skeleton) {
            this.spine.skeleton.setSkinByName(this.skinName);
        }
        this.scheduleImpact();
        this.scheduleDestroy();

        soundManager.playSoundDelayed("sfx/volley-of-arrows/shoot-4", 100, { volume: 0.3 });
    }

    scheduleImpact() {
        this.scene.time.delayedCall(this.impactDelayMs, () => {
            if (!this.isActive) return;
            const hitCount = this.killEnemiesInRadius();
            if (hitCount > 0) {
                soundManager.playSound("sfx/volley-of-arrows/kill-1", { volume: 0.25 });
            } else {
                soundManager.playSound(
                    "sfx/volley-of-arrows/miss-2",
                    { volume: 0.15 }
                );
            }

            if (this.starCount === 3) {
                soundManager.playSound("sfx/volley-of-arrows/explosion-1", { volume: 0.25 });
            }
        });
    }

    scheduleDestroy() {
        this.scene.time.delayedCall(this.lifetimeMs, () => {
            this.destroy();
        });
    }

    killEnemiesInRadius() {
        const enemies = this.scene.enemyManager?.getEnemies?.() ?? [];
        let hitCount = 0;
        for (const enemy of enemies) {
            if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) continue;

            const enemyHitRadius = this.getEnemyHitRadius(enemy);
            const distance = Math.hypot(enemy.spine.x - this.x, enemy.spine.y - this.y);
            if (distance > this.radius + enemyHitRadius) continue;

            this.applyNormalDamage(enemy);
            hitCount += 1;
        }
        return hitCount;
    }

    applyNormalDamage(enemy) {
        const enemyHealth = typeof enemy.health === "number" ? enemy.health : Infinity;
        const willDie = this.damage >= enemyHealth;
        if (willDie && typeof enemy.dieNormally === "function") {
            enemy.dieNormally();
            return;
        }
        if (willDie && typeof enemy.startDeathAnimation === "function") {
            enemy.startDeathAnimation(NORMAL_DEATH_CAUSE, NORMAL_DEATH_ANIMATION);
            return;
        }
        enemy.onHit(this.damage);
    }

    getEnemyHitRadius(enemy) {
        if (typeof enemy.getHitRadius === "function") {
            return Math.max(0, enemy.getHitRadius());
        }
        if (typeof enemy.hitRadius === "number") {
            return Math.max(0, enemy.hitRadius);
        }
        if (enemy.walkArea?.width) {
            return Math.max(0, enemy.walkArea.width / 2);
        }
        return 0;
    }

    update() {
        if (!this.isActive || !this.spine) return;
    }

    destroy() {
        if (!this.isActive) return;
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
