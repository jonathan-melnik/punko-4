// -------------------------------------------------
// Effects Manager - Handles visual effects
// -------------------------------------------------

import Phaser from "phaser";
import { screenUtils } from "../utils/screen-utils.js";
import { soundManager } from "../managers/sound-manager.js";
import { WORLD_DEPTH } from "../config/depth-config.js";

const ZOMBIE_BREAKER_PARTICLES_SKELETON_KEY = "zombie-breaker-particles-data";
/** ZombieBreakerParticles skins reference `Punko-4.atlas` (loaded as `all-atlas`). */
const ZOMBIE_BREAKER_PARTICLES_ATLAS_KEY = "all-atlas";
const BALLS_BOMB_EXPLOSION_SKELETON_KEY = "boom-effect-data";
const BALLS_BOMB_EXPLOSION_ANIMATION = "explosion/normal_explosion_hit";

export class EffectsManager {
    resolveSpineAnimationName(spineObject, preferredAnimationName) {
        const preferred = typeof preferredAnimationName === "string" ? preferredAnimationName.trim() : "";
        if (!preferred) {
            return null;
        }
        const animationData = spineObject?.skeleton?.data;
        const findAnimation = animationData?.findAnimation?.bind(animationData);
        if (typeof findAnimation === "function") {
            if (findAnimation(preferred)) {
                return preferred;
            }
            const suffixMatch = animationData?.animations?.find?.((entry) => (
                typeof entry?.name === "string" && entry.name.endsWith(`/${preferred}`)
            ));
            if (suffixMatch?.name) {
                return suffixMatch.name;
            }
            return null;
        }
        return preferred;
    }

    constructor(scene) {
        this.scene = scene;
    }

    spawnRipple(x, y) {
        const ripple = this.scene.shapeManager.addCircle({
            x,
            y,
            radius: 10,
            fillColor: 0xffffff,
            fillAlpha: 0.25,
            depth: WORLD_DEPTH.RIPPLE_EFFECT,
        });

        this.scene.tweens.add({
            targets: ripple,
            radius: 50,
            alpha: 0,
            duration: 420,
            ease: "Quad.easeOut",
            onComplete: () => ripple.destroy(),
        });
    }

    showHitEffect(x, y) {
        const maxRand = 20;
        x += Math.random() * maxRand - maxRand / 2;
        y += Math.random() * maxRand - maxRand / 2 - 5;
        const hitEffect = this.scene.imageManager.addImageWithConfig({
            assetKey: "Hit",
            x: x,
            y: y,
            depth: WORLD_DEPTH.HIT_EFFECT,
            scale: 0.4,
        });

        this.scene.time.delayedCall(300, () => {
            if (hitEffect && hitEffect.active) {
                hitEffect.destroy();
            }
        });
    }

    showDamageNumber(x, y, damage) {
        const fontSize = 2 * 16;

        const damageText = this.scene.textManager.addText({
            text: `${Math.round(damage)}`,
            x: x,
            y: y,
            fontSize: `${fontSize}px`,
            fill: "#ffffff",
            fontFamily: "'Lilita One', Arial, sans-serif",
            align: "center",
            depth: WORLD_DEPTH.DAMAGE_NUMBER,
            fontStyle: "bold",
            strokeThickness: 8,
            scale: 0.5, // I had to scale up the fontSize and scale down the scale because of zoom(when I fix zoom I can remove this)
        });

        const baseMoveDistance = 20;
        const moveDistance = screenUtils.designToScreenValue(baseMoveDistance);

        damageText.setAlpha(1);

        this.scene.tweens.add({
            targets: damageText,
            y: y - moveDistance,
            duration: 1000,
            ease: "Power2.easeOut",
        });

        this.scene.tweens.add({
            targets: damageText,
            alpha: 0,
            delay: 800,
            duration: 200,
            ease: "Power2.easeOut",
            onComplete: () => {
                damageText.destroy();
            },
        });
    }

    playNormalTurnOffEffect(x, y, depth = WORLD_DEPTH.ENEMY_LAYER + 0.2, scale) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !this.scene?.spineManager) {
            return;
        }
        const effect = this.scene.spineManager.createSpine(
            x,
            y,
            "effects-data",
            "all-atlas",
            null,
            false
        );
        if (!effect?.animationState) {
            effect?.destroy?.();
            return;
        }
        effect.setDepth(depth);
        if (Number.isFinite(scale)) {
            effect.setScale(scale);
        }
        effect.animationState.setAnimation(0, "normal_turn_off_effect", false);
        const trackEntry = effect.animationState.getCurrent(0);
        if (trackEntry) {
            trackEntry.listener = {
                complete: () => {
                    if (effect?.active) {
                        effect.destroy();
                    }
                },
            };
            return;
        }
        this.scene.time.delayedCall(1000, () => {
            if (effect?.active) {
                effect.destroy();
            }
        });
    }

    /**
     * Aim-ball wall/block bounce: plays `hit` on ZombieBreakerParticles, rotated to surface tangent.
     * @param {number} x
     * @param {number} y
     * @param {number} directionRadians — Phaser `setRotation` angle.
     * @param {number} [depth]
     * @param {number} [scale]
     */
    playZombieBreakerBounceHit(x, y, directionRadians, depth = WORLD_DEPTH.PROJECTILE + 0.25, scale) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(directionRadians) || !this.scene?.spineManager) {
            return;
        }
        if (!this.scene.cache?.json?.exists?.(ZOMBIE_BREAKER_PARTICLES_SKELETON_KEY)) {
            return;
        }
        const effect = this.scene.spineManager.createSpine(
            x,
            y,
            ZOMBIE_BREAKER_PARTICLES_SKELETON_KEY,
            ZOMBIE_BREAKER_PARTICLES_ATLAS_KEY,
            null,
            false,
        );
        if (!effect?.animationState) {
            effect?.destroy?.();
            return;
        }
        effect.setDepth(depth);
        if (Number.isFinite(scale)) {
            effect.setScale(scale);
        }
        effect.setRotation(directionRadians);
        effect.animationState.setAnimation(0, "hit", false);
        const trackEntry = effect.animationState.getCurrent(0);
        if (trackEntry) {
            trackEntry.listener = {
                complete: () => {
                    if (effect?.active) {
                        effect.destroy();
                    }
                },
            };
            return;
        }
        this.scene.time.delayedCall(1000, () => {
            if (effect?.active) {
                effect.destroy();
            }
        });
    }

    playBallsBombExplosionEffect(x, y, depth = WORLD_DEPTH.ENEMY_LAYER + 0.3, scale = 0.75) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !this.scene?.spineManager) {
            return;
        }
        if (!this.scene.cache?.json?.exists?.(BALLS_BOMB_EXPLOSION_SKELETON_KEY)) {
            return;
        }
        const effect = this.scene.spineManager.createSpine(
            x,
            y,
            BALLS_BOMB_EXPLOSION_SKELETON_KEY,
            "all-atlas",
            null,
            false,
        );
        if (!effect?.animationState) {
            effect?.destroy?.();
            return;
        }
        effect.setDepth(depth);
        effect.setScale(scale);
        const animationName = this.resolveSpineAnimationName(effect, BALLS_BOMB_EXPLOSION_ANIMATION);
        if (!animationName) {
            effect.destroy();
            return;
        }
        effect.animationState.setAnimation(0, animationName, false);
        const trackEntry = effect.animationState.getCurrent(0);
        if (trackEntry) {
            trackEntry.listener = {
                complete: () => {
                    if (effect?.active) {
                        effect.destroy();
                    }
                },
            };
            return;
        }
        this.scene.time.delayedCall(1000, () => {
            if (effect?.active) {
                effect.destroy();
            }
        });
    }
}
