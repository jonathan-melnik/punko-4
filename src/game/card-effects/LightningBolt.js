// -------------------------------------------------
// Lightning Bolt - Random strike that deals configurable electricity damage in a radius.
// -------------------------------------------------

import { WORLD_DEPTH } from "../../config/depth-config.js";
import { CardId } from "../../config/card-data.js";
import { getSpellDamageByLevel } from "../../config/damage-config.js";
import { soundManager } from "../../managers/sound-manager.js";

const DEFAULT_STRIKE_RADIUS = 45;
const DEFAULT_LIFETIME_MS = 700;
const DEFAULT_LIGHTNING_DAMAGE = getSpellDamageByLevel(CardId.LightningBolt, 1);
const IMPACT_DELAY_MS = 0;
const START_ANIMATION_AT_FRAME = 6;
const ASSUMED_ANIMATION_FPS = 30;
const STAR_TO_SKIN = {
    1: "Mini",
    2: "Normal",
    3: "Mega",
};

export class LightningBolt {
    constructor(scene, x, y, options = {}) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.starCount = Math.max(1, Math.min(3, options.starCount ?? 1));
        this.radius = Math.max(1, options.radius ?? DEFAULT_STRIKE_RADIUS);
        this.damage = Math.max(1, options.damage ?? DEFAULT_LIGHTNING_DAMAGE);
        this.lifetimeMs = Math.max(IMPACT_DELAY_MS + 200, options.lifetimeMs ?? DEFAULT_LIFETIME_MS);
        this.spine = null;
        this.isActive = true;
    }

    create() {
        const scale = 0.35;
        const spineYOffset = -1320 * scale;
        this.spine = this.scene.spineManager.createSpine(
            this.x,
            this.y + spineYOffset,
            "lightning-bolt-data",
            "all-atlas",
            "idle",
            false
        );
        // draw a circle around the spine
        this.spine.setScale(scale);
        this.spine.setDepth(WORLD_DEPTH.LIGHTNING_BOLT);
        if (this.spine?.skeleton) {
            this.spine.skeleton.setSkinByName("Normal");
        }
        this.jumpAnimationAhead();
        this.scheduleImpact();
        this.scheduleDestroy();

        soundManager.playSoundDelayed("sfx/lightning-bolt/strike-3", 0, { volume: 0.15 });
    }

    jumpAnimationAhead() {
        if (!this.spine?.animationState || !this.spine?.skeleton) return;

        const track = this.spine.animationState.getCurrent(0);
        const animation = this.spine.skeleton.data?.findAnimation("idle");
        if (!track || !animation?.duration) return;

        const offsetSeconds = START_ANIMATION_AT_FRAME / ASSUMED_ANIMATION_FPS;
        const safeOffset = Math.min(offsetSeconds, Math.max(0, animation.duration - 0.01));
        track.trackTime = safeOffset;
        track.animationLast = safeOffset;
    }

    scheduleImpact() {
        this.scene.time.delayedCall(IMPACT_DELAY_MS, () => {
            if (!this.isActive) return;
            const { deathByElectricCount } = this.killEnemiesInRadius();
            if (deathByElectricCount > 0) {
                soundManager.playSoundDelayed("sfx/lightning-bolt/electrified-3", 300, { volume: 0.35 });
            }
        });
    }

    killEnemiesInRadius() {
        const enemies = this.scene.enemyManager?.getEnemies?.() ?? [];
        let hitCount = 0;
        let deathByElectricCount = 0;
        for (const enemy of enemies) {
            if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) continue;
            const enemyHitRadius = this.getEnemyHitRadius(enemy);
            const dx = enemy.spine.x - this.x;
            const dy = enemy.spine.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance <= this.radius + enemyHitRadius) {
                if (this.applyElectricDamage(enemy)) deathByElectricCount += 1;
                hitCount += 1;
            }
        }
        return { hitCount, deathByElectricCount };
    }

    applyElectricDamage(enemy) {
        const enemyHealth = typeof enemy.health === "number" ? enemy.health : Infinity;
        const willDie = this.damage >= enemyHealth;
        if (willDie && typeof enemy.dieFromElectricity === "function") {
            enemy.dieFromElectricity();
            return true;
        }
        enemy.onHit(this.damage);
        return false;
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

    scheduleDestroy() {
        this.scene.time.delayedCall(this.lifetimeMs, () => {
            this.destroy();
        });
    }

    update() {
        if (!this.isActive || !this.spine) return;
        // this.spine.setPosition(this.x, this.y);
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
