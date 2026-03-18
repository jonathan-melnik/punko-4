// -------------------------------------------------
// Fireball - Upward-moving card projectile that deals configurable fire damage.
// -------------------------------------------------

import { ProjectileMovementStraightDirection } from "../projectile-movement/ProjectileMovementStraightDirection.js";
import { CardId } from "../../config/card-data.js";
import { getSpellDamageByLevel } from "../../config/damage-config.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";
import { isProductionBuild, versionsConfig } from "../../config/game-config.js";
import { soundManager } from "../../managers/sound-manager.js";

const DEFAULT_FIREBALL_DAMAGE = getSpellDamageByLevel(CardId.Fireball, 1);
const SHOW_DEBUG_AOE_CIRCLE = false && !isProductionBuild;
const FIREBALL_HIT_ANIMATION_BY_LEVEL = {
    1: "fireball/mini_fireball_hit",
    2: "fireball/normal_fireball_hit",
    3: "fireball/mega_fireball_hit",
};

export class Fireball {
    constructor(scene, startX, startY, options = {}) {
        this.scene = scene;
        this.x = startX;
        this.y = startY;
        this.startX = startX;
        this.startY = startY;
        this.starCount = Math.max(1, Math.min(3, options.starCount ?? 1));
        this.damage = Math.max(1, options.damage ?? DEFAULT_FIREBALL_DAMAGE);
        this.visualScale = Math.max(0.1, options.visualScale ?? options.scale ?? 1);
        this.areaScale = Math.max(0.1, options.areaScale ?? options.scale ?? 1);
        this.skinName = options.skinName ?? "Mini";
        this.spine = null;
        this.hitRadiusDebugGraphics = null;
        this.isActive = true;
        this.pendingDestroy = false;
        this.destroyAtTime = 0;
        this.destroyEffectX = null;
        this.destroyEffectY = null;
        this.hitRadius = 20 * this.areaScale;
        this.closeEnemiesHitRadius = 40 * this.areaScale;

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
        this.spine.setScale(this.visualScale);
        this.spine.setDepth(WORLD_DEPTH.FIREBALL);
        this.spine.skeleton.setSkinByName(this.skinName);
        if (SHOW_DEBUG_AOE_CIRCLE) {
            this.hitRadiusDebugGraphics = this.scene.add.graphics();
            this.hitRadiusDebugGraphics.setDepth(WORLD_DEPTH.FIREBALL + 0.01);
            this.hitRadiusDebugGraphics.lineStyle(2, 0xff6b00, 0.9);
            this.hitRadiusDebugGraphics.strokeCircle(0, 0, this.hitRadius);
            this.hitRadiusDebugGraphics.lineStyle(2, 0xffd166, 0.75);
            this.hitRadiusDebugGraphics.strokeCircle(0, 0, this.closeEnemiesHitRadius);
        }
        this.movement.setup();
    }

    syncSpritePosition() {
        if (this.spine) {
            this.spine.setPosition(this.x, this.y);
        }
        if (this.hitRadiusDebugGraphics) {
            this.hitRadiusDebugGraphics.setPosition(this.x, this.y);
        }
    }

    update(delta) {
        if (!this.isActive || !this.spine) return;
        this.movement.update(delta);
        if (this.pendingDestroy) {
            if (this.scene.time.now >= this.destroyAtTime) {
                this.finalizeDestroy();
            }
            return;
        }

        this.applyEnemyDamage();
        if (this.movement.isComplete()) {
            this.destroy();
        }
    }

    applyEnemyDamage() {
        const enemies = this.scene.enemyManager?.getEnemies?.() ?? [];
        for (const enemy of enemies) {
            if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) continue;
            const enemyHitRadius = this.getEnemyHitRadius(enemy);
            const dx = enemy.spine.x - this.x;
            const dy = enemy.spine.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance <= this.hitRadius + enemyHitRadius) {
                this.applyFireDamage(enemy);
                // damage other enemies close to the fireball impact
                for (const enemy of enemies) {
                    if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) continue;
                    const enemyHitRadius = this.getEnemyHitRadius(enemy);
                    const dx = enemy.spine.x - this.x;
                    const dy = enemy.spine.y - this.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    if (distance <= this.closeEnemiesHitRadius + enemyHitRadius) {
                        this.applyFireDamage(enemy);
                    }
                }
                this.destroy();
                break;
            }
        }
    }

    applyFireDamage(enemy) {
        const enemyHealth = typeof enemy.health === "number" ? enemy.health : Infinity;
        const willDie = this.damage >= enemyHealth;
        if (willDie && typeof enemy.dieFromFire === "function") {
            enemy.dieFromFire();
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

    destroy() {
        if (!this.isActive || this.pendingDestroy) {
            return;
        }
        this.pendingDestroy = true;
        this.destroyEffectX = this.x;
        this.destroyEffectY = this.y;
        this.destroyAtTime = this.scene.time.now + 50;
        soundManager.playSoundDelayed("sfx/fireball/explosion-6", 0, { volume: 0.5 });
    }

    finalizeDestroy() {
        if (!this.isActive) {
            return;
        }
        if (versionsConfig.useFireballHitDestroyEffect) {
            this.playDestroyEffect2();
        } else {
            this.playDestroyEffect();
        }
        if (this.hitRadiusDebugGraphics) {
            this.hitRadiusDebugGraphics.destroy();
            this.hitRadiusDebugGraphics = null;
        }
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
        this.pendingDestroy = false;
        this.destroyAtTime = 0;
        this.destroyEffectX = null;
        this.destroyEffectY = null;
        this.isActive = false;
    }

    playDestroyEffect2() {
        if (!this.scene?.spineManager) return;

        const effectX = this.destroyEffectX ?? this.x;
        const effectY = this.destroyEffectY ?? this.y + this.areaScale * 10;
        const animationName = FIREBALL_HIT_ANIMATION_BY_LEVEL[this.starCount] ?? "fireball/mini_fireball_hit";

        const effect = this.scene.spineManager.createSpine(
            effectX,
            effectY,
            "fireball-hit-effects-data",
            "all-atlas",
            animationName,
            false
        );
        effect.setDepth(WORLD_DEPTH.FIREBALL_DESTROY_EFFECT);

        if (this.starCount === 1) {
            effect.setScale(1);
        } else if (this.starCount === 2) {
            effect.setScale(0.9);
        } else if (this.starCount === 3) {
            effect.setScale(0.75);
        }

        const trackEntry = effect.animationState.getCurrent(0);
        if (trackEntry) {
            trackEntry.listener = {
                complete: () => {
                    if (effect?.active) effect.destroy();
                },
            };
        } else {
            this.scene.time.delayedCall(1000, () => {
                if (effect?.active) effect.destroy();
            });
        }
    }

    playDestroyEffect() {
        if (!this.scene?.spineManager) return;

        const effectX = this.destroyEffectX ?? this.x;
        const effectY = this.destroyEffectY ?? this.y;
        const offsetEffectY = this.areaScale * 10;

        const effect = this.scene.spineManager.createSpine(
            effectX,
            effectY + offsetEffectY,
            "effects-data",
            "all-atlas",
            null,
            false
        );
        // Make the destroy effect scale bigger with each fireball level
        const starCount = this.starCount || 1;
        // Scale increases: level 1 = 0.65, level 2 = 0.85, level 3 = 1.1
        const baseScale = 0.65;
        const scaleByLevel = [0, 0.65, 0.95, 1.35];
        effect.setScale(scaleByLevel[starCount] || baseScale);
        effect.setDepth(WORLD_DEPTH.FIREBALL_DESTROY_EFFECT);
        effect.animationState.setAnimation(0, "normal_turn_off_effect", false);

        const trackEntry = effect.animationState.getCurrent(0);
        if (trackEntry) {
            trackEntry.listener = {
                complete: () => {
                    if (effect?.active) effect.destroy();
                },
            };
        } else {
            this.scene.time.delayedCall(1000, () => {
                if (effect?.active) effect.destroy();
            });
        }

        const topEffect = this.scene.spineManager.createSpine(
            effectX,
            effectY + offsetEffectY,
            "effects-data",
            "all-atlas",
            null,
            false
        );
        topEffect.setDepth(WORLD_DEPTH.FIREBALL_TOP_EFFECT);
        topEffect.animationState.setAnimation(0, "normal_prop_destruction", false);
        // make it play faster
        topEffect.animationState.timeScale = 2.3;
        // randomly flip it
        topEffect.setScale(0.45, (Math.random() < 0.5 ? -1 : 1) * 0.45);

        const topTrackEntry = topEffect.animationState.getCurrent(0);
        if (topTrackEntry) {
            topTrackEntry.listener = {
                complete: () => {
                    if (topEffect?.active) topEffect.destroy();
                },
            };
        } else {
            this.scene.time.delayedCall(1000, () => {
                if (topEffect?.active) topEffect.destroy();
            });
        }
    }

    shouldRemove() {
        return !this.isActive;
    }
}
