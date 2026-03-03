// -------------------------------------------------
// MagicShield - Shield at base center; blocks base damage, has health, plays active then idle
// -------------------------------------------------

import { screenUtils } from "../../../utils/screen-utils.js";
import { gameConfig } from "../../../config/game-config.js";
import Phaser from "phaser";

const SHIELD_HEALTH_DEFAULT = 1000;
const SHIELD_DEPTH = 12;
const SHIELD_HIT_EFFECT_DEPTH = SHIELD_DEPTH + 1;

export class MagicShield {
    constructor(scene, y, health = SHIELD_HEALTH_DEFAULT, circleCenterX = null, circleCenterY = null, circleRadius = null) {
        this.scene = scene;
        this.health = health;
        this.destroyed = false;

        const x = screenUtils.getDesignCenterX();
        this.circleCenterX = circleCenterX ?? x;
        this.circleCenterY = circleCenterY ?? y;
        this.circleRadius = circleRadius;

        console.log("[MagicShield] constructor", {
            circleCenterX,
            circleCenterY,
            circleRadius,
        });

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
        this.showHitEffect2(hitX, hitY);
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

    showHitEffect2(hitX = null, hitY = null) {
        if (this.destroyed || !this.scene?.imageManager || !this.scene?.tweens) {
            return;
        }

        const baseX = hitX ?? this.spine.x;
        const baseY = hitY ?? this.spine.y;
        const sourceDxRaw = baseX - this.circleCenterX;
        const sourceDyRaw = baseY - this.circleCenterY;
        const sourceDistRaw = Math.hypot(sourceDxRaw, sourceDyRaw);
        const fallbackAngle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const sourceAngle = sourceDistRaw > 0.001 ? Math.atan2(sourceDyRaw, sourceDxRaw) : fallbackAngle;
        const sourceDist = Math.max(sourceDistRaw, 1);
        const sourceNx = Math.cos(sourceAngle);
        const sourceNy = Math.sin(sourceAngle);

        // Tangent vector for placing and orienting oval hit effects along the shield arc.
        const tangentX = -sourceNy;
        const tangentY = sourceNx;
        // Push effect slightly outward so it appears closer to enemies at impact.
        const radialOffset = Phaser.Math.FloatBetween(10, 22);
        const tangentOffset = Phaser.Math.FloatBetween(-3, 3);
        const baseRadius = this.circleRadius ?? sourceDist;
        const impactDistance = baseRadius + radialOffset;
        const x = this.circleCenterX + sourceNx * impactDistance + tangentX * tangentOffset;
        const y = this.circleCenterY + sourceNy * impactDistance + tangentY * tangentOffset;

        const startScaleX = Phaser.Math.FloatBetween(0.2, 0.34);
        const startScaleY = startScaleX * Phaser.Math.FloatBetween(0.45, 0.7);
        const endScaleX = startScaleX * Phaser.Math.FloatBetween(2.8, 3.8);
        const endScaleY = startScaleY * Phaser.Math.FloatBetween(1.7, 2.5);
        const duration = Phaser.Math.Between(170, 300);
        const startAlpha = Phaser.Math.FloatBetween(0.75, 1);
        // Keep the effect "laid on top" of the shield while still rotating across the perimeter.
        // Left hits tilt left, center stays flat, right hits tilt right.
        const perimeterTiltDeg = Phaser.Math.Clamp(sourceNx * 38, -38, 38) + Phaser.Math.FloatBetween(-4, 4);
        // if (this.scene?.shapeManager) {
        //     const hitLine = this.scene.shapeManager.addShape({ depth: SHIELD_HIT_EFFECT_DEPTH - 0.1 });
        //     hitLine.lineStyle(2, 0x66ddff, 0.9);
        //     hitLine.beginPath();
        //     hitLine.moveTo(baseX, baseY);
        //     hitLine.lineTo(this.circleCenterX, this.circleCenterY);
        //     hitLine.strokePath();

        //     this.scene.tweens.add({
        //         targets: hitLine,
        //         alpha: 0,
        //         duration: 220,
        //         ease: "Sine.easeOut",
        //         onComplete: () => {
        //             if (hitLine && hitLine.active) {
        //                 hitLine.destroy();
        //             }
        //         },
        //     });
        // }
        const effect = this.scene.imageManager.addImageWithConfig({
            assetKey: "circleEffectiveEffect",
            x,
            y,
            depth: SHIELD_HIT_EFFECT_DEPTH,
            scaleX: startScaleX,
            scaleY: startScaleY,
            alpha: startAlpha,
        });
        if (!effect) {
            return;
        }
        effect.setAngle(perimeterTiltDeg);

        this.scene.tweens.add({
            targets: effect,
            scaleX: endScaleX,
            scaleY: endScaleY,
            alpha: 0,
            angle: perimeterTiltDeg + Phaser.Math.FloatBetween(-3, 3),
            duration,
            ease: "Back.easeOut",
            onComplete: () => {
                if (effect && effect.active) {
                    effect.destroy();
                }
            },
        });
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
