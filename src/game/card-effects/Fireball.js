// -------------------------------------------------
// Fireball - Upward-moving card projectile that deals configurable fire damage.
// -------------------------------------------------

import { ProjectileMovementStraightDirection } from "../projectile-movement/ProjectileMovementStraightDirection.js";
import { CardId } from "../../config/card-data.js";
import { getSpellDamageByLevel } from "../../config/damage-config.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";
import { soundManager } from "../../managers/sound-manager.js";

const DEFAULT_FIREBALL_DAMAGE = getSpellDamageByLevel(CardId.Fireball, 1);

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
        this.isActive = true;
        this.pendingDestroy = false;
        this.destroyAtTime = 0;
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
        this.destroyAtTime = this.scene.time.now + 50;
        soundManager.playSoundDelayed("sfx/fireball/explosion-6", 0, { volume: 0.5 });
    }

    finalizeDestroy() {
        if (!this.isActive) {
            return;
        }
        this.playDestroyEffect();
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
        this.pendingDestroy = false;
        this.destroyAtTime = 0;
        this.isActive = false;
    }

    playDestroyEffect() {
        if (!this.scene?.spineManager) return;

        const offsetEffectY = 0;

        const effect = this.scene.spineManager.createSpine(
            this.x,
            this.y + offsetEffectY,
            "effects-data",
            "all-atlas",
            null,
            false
        );
        effect.setScale(0.65);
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
            this.x,
            this.y + offsetEffectY,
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
