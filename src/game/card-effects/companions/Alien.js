// -------------------------------------------------
// Alien - Companion on the base next to Punko; lock-in 3s then piercing shot, red line while locking.
// -------------------------------------------------

import { AlienChainShooter } from "../../projectiles/AlienChainShooter.js";
import { eventBus, events } from "../../eventBus.js";
import { gameState } from "../../game-state.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { versionsConfig } from "../../../config/game-config.js";
import { AlienLockLineRenderer } from "./AlienLockLineRenderer.js";

const LINE_WIDTH = 5;
const LINE_COLOR = 0x60ff00;
const MUZZLE_OFFSET_X = 8;
const MUZZLE_OFFSET_Y = -28;
const TARGET_OFFSET_Y = -10;
const ARC_CONTROL_BASE_OFFSET_Y = 20;
const ARC_CONTROL_SCALE_BY_DISTANCE = 0.15;
const ARC_SEGMENTS = 16;
const LOCK_LINE_DEPTH = 15;
const WEAPON_CONTAINER_DEPTH = 13;
const WEAPON_PIVOT_OFFSET_X = 10;
const WEAPON_PIVOT_OFFSET_Y = -22;
const WEAPON_LOCAL_X = 8;
const WEAPON_LOCAL_Y = 0;
const WEAPON_CONTAINER_SCALE = 0.2;
const WEAPON_ASSET_KEY = "alien-weapon-aim.png";
const TARGET_EFFECT_DEPTH = 14;
const TARGET_EFFECT_OFFSET_Y = -10;
const TARGET_EFFECT_PRESET = "fullCombo";
// Available presets: "starPulse", "starCirclePulse", "fullCombo"
const TARGET_EFFECT_FRAMES = {
    circle: "circleEffectiveEffect.png",
    star: "flashEffectiveEffect.png",
    light: "lightEffectiveEffect.png",
};

export class Alien {
    constructor(scene, x, y, options = {}) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.1;
        this.initialFacingRight = options.initialFacingRight ?? false;


        this.spine = this.scene.spineManager.createSpine(
            this._x,
            this._y,
            "alien-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.initialFacingRight ? -this.scale : this.scale, this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("laser_gun");
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;
        this.weaponContainer = null;
        this.weaponSprite = null;
        this.isAiming = false;
        this.targetEffectFrameMap = this.loadTargetEffectFrames();
        this.targetEffects = [];
        this.lockLineRenderer = new AlienLockLineRenderer(this.scene, {
            lineWidth: LINE_WIDTH,
            baseColor: LINE_COLOR,
            depth: LOCK_LINE_DEPTH,
            arcSegments: ARC_SEGMENTS,
            arcControlBaseOffsetY: ARC_CONTROL_BASE_OFFSET_Y,
            arcControlScaleByDistance: ARC_CONTROL_SCALE_BY_DISTANCE,
            targetOffsetY: TARGET_OFFSET_Y,
        });

        const enemyManager = this.scene.enemyManager;
        this.shooter = new AlienChainShooter(this.scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
            onAimStateChange: aiming => this.onAimStateChange(aiming),
            onAimUpdate: aimData => this.onAimUpdate(aimData),
            onClearLockLine: () => this.clearLockLine(),
            getIdleDurationMs: () => getCardLevelConfig(CardId.Alien, gameState.getCardLevel(CardId.Alien))?.idleDurationMs ?? 2000,
            getLockDurationMs: () => 3000,
            getExtraTargetCount: () => getCardLevelConfig(CardId.Alien, gameState.getCardLevel(CardId.Alien))?.extraTargets ?? 0,
        });

        this.createAimingWeaponRig();
        this.playAppearanceAnimationIfEnabled();
    }

    createAimingWeaponRig() {
        const weaponFrame = this.scene.assets.findAtlasFrame(WEAPON_ASSET_KEY);
        if (!weaponFrame) {
            console.warn(`[Alien] Weapon frame not found: ${WEAPON_ASSET_KEY}`);
            return;
        }

        this.weaponContainer = this.scene.add.container(this._x, this._y);
        this.weaponContainer.setDepth(WEAPON_CONTAINER_DEPTH);
        this.weaponContainer.setScale(WEAPON_CONTAINER_SCALE);
        this.weaponContainer.setVisible(false);
        eventBus.emit(events.gameObject.created, this.weaponContainer, false);

        this.weaponSprite = this.scene.add.image(
            WEAPON_LOCAL_X,
            WEAPON_LOCAL_Y,
            weaponFrame.atlasKey,
            weaponFrame.frameName
        );
        this.weaponSprite.setOrigin(0.3, 0.5);
        this.weaponContainer.add(this.weaponSprite);
    }

    loadTargetEffectFrames() {
        const frameMap = {};
        for (const [name, key] of Object.entries(TARGET_EFFECT_FRAMES)) {
            const frame = this.scene.assets.findAtlasFrame(key);
            if (!frame) {
                console.warn(`[Alien] Target effect frame not found: ${key}`);
                continue;
            }
            frameMap[name] = frame;
        }
        return frameMap;
    }

    createTargetEffectSlot() {
        const slot = {
            container: this.scene.add.container(0, 0),
            star: null,
            circle: null,
            light: null,
            tweens: [],
            active: false,
        };
        slot.container.setDepth(TARGET_EFFECT_DEPTH);
        slot.container.setVisible(false);
        eventBus.emit(events.gameObject.created, slot.container, false);

        if (this.targetEffectFrameMap.light) {
            slot.light = this.scene.add.image(
                0,
                0,
                this.targetEffectFrameMap.light.atlasKey,
                this.targetEffectFrameMap.light.frameName
            );
            slot.container.add(slot.light);
        }
        if (this.targetEffectFrameMap.circle) {
            slot.circle = this.scene.add.image(
                0,
                0,
                this.targetEffectFrameMap.circle.atlasKey,
                this.targetEffectFrameMap.circle.frameName
            );
            slot.container.add(slot.circle);
        }
        if (this.targetEffectFrameMap.star) {
            slot.star = this.scene.add.image(
                0,
                0,
                this.targetEffectFrameMap.star.atlasKey,
                this.targetEffectFrameMap.star.frameName
            );
            slot.container.add(slot.star);
        }

        this.resetTargetEffectVisual(slot);
        return slot;
    }

    ensureTargetEffectSlots(requiredCount) {
        while (this.targetEffects.length < requiredCount) {
            this.targetEffects.push(this.createTargetEffectSlot());
        }
    }

    resetTargetEffectVisual(slot) {
        if (slot.light) {
            slot.light.setVisible(false);
            slot.light.setAlpha(0);
            slot.light.setScale(0.01);
            slot.light.setRotation(0);
        }
        if (slot.circle) {
            slot.circle.setVisible(false);
            slot.circle.setAlpha(0);
            slot.circle.setScale(0.01);
            slot.circle.setRotation(0);
        }
        if (slot.star) {
            slot.star.setVisible(false);
            slot.star.setAlpha(0);
            slot.star.setScale(0.01);
            slot.star.setRotation(0);
        }
    }

    startTargetEffectAnimation(slot) {
        if (slot.active) return;
        slot.active = true;
        this.resetTargetEffectVisual(slot);

        if (TARGET_EFFECT_PRESET === "starPulse") {
            if (!slot.star) return;
            slot.star.setVisible(true);
            slot.star.setAlpha(0.85);
            slot.star.setScale(0.24);
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.star,
                alpha: { from: 1, to: 0.35 },
                duration: 220,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut",
            }));
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.star,
                scale: { from: 0.2, to: 0.3 },
                duration: 300,
                yoyo: true,
                repeat: -1,
                ease: "Quad.easeInOut",
            }));
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.star,
                angle: { from: 0, to: 45 },
                duration: 900,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut",
            }));
            return;
        }

        if (TARGET_EFFECT_PRESET === "starCirclePulse") {
            if (slot.circle) {
                slot.circle.setVisible(true);
                slot.circle.setAlpha(0.5);
                slot.circle.setScale(0.36);
                slot.tweens.push(this.scene.tweens.add({
                    targets: slot.circle,
                    scale: { from: 0.32, to: 0.4 },
                    duration: 380,
                    yoyo: true,
                    repeat: -1,
                    ease: "Sine.easeInOut",
                }));
                slot.tweens.push(this.scene.tweens.add({
                    targets: slot.circle,
                    alpha: { from: 0.65, to: 0.25 },
                    duration: 340,
                    yoyo: true,
                    repeat: -1,
                    ease: "Sine.easeInOut",
                }));
            }
            if (slot.star) {
                slot.star.setVisible(true);
                slot.star.setAlpha(0.95);
                slot.star.setScale(0.23);
                slot.tweens.push(this.scene.tweens.add({
                    targets: slot.star,
                    alpha: { from: 1, to: 0.5 },
                    duration: 200,
                    yoyo: true,
                    repeat: -1,
                    ease: "Quad.easeInOut",
                }));
                slot.tweens.push(this.scene.tweens.add({
                    targets: slot.star,
                    angle: { from: 0, to: 90 },
                    duration: 1000,
                    repeat: -1,
                    ease: "Linear",
                }));
            }
            return;
        }

        if (slot.light) {
            slot.light.setVisible(true);
            slot.light.setAlpha(0.15);
            slot.light.setScale(1);
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.light,
                alpha: { from: 0.08, to: 0.25 },
                duration: 300,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut",
            }));
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.light,
                scale: { from: 0.52, to: 0.7 },
                duration: 420,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut",
            }));
        }
        if (slot.circle) {
            slot.circle.setVisible(true);
            slot.circle.setAlpha(0.65);
            slot.circle.setScale(0.4);
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.circle,
                angle: { from: 0, to: 360 },
                duration: 500,
                repeat: -1,
                ease: "Linear",
            }));
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.circle,
                alpha: { from: 0.55, to: 0.2 },
                duration: 350,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut",
            }));
        }
        if (slot.star) {
            slot.star.setVisible(true);
            slot.star.setAlpha(1);
            slot.star.setTint(LINE_COLOR);
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.star,
                alpha: { from: 1, to: 0.75 },
                duration: 180,
                yoyo: true,
                repeat: -1,
                ease: "Quad.easeOut",
            }));
            slot.tweens.push(this.scene.tweens.add({
                targets: slot.star,
                scale: { from: 0.7, to: 0.9 },
                duration: 100,
                yoyo: true,
                repeat: -1,
                ease: "Back.easeOut",
            }));
        }
    }

    stopTargetEffectAnimation(slot) {
        if (!slot.active && !slot.container.visible) return;
        for (const tween of slot.tweens) {
            tween?.remove();
        }
        slot.tweens.length = 0;
        slot.active = false;
        slot.container.setVisible(false);
        this.resetTargetEffectVisual(slot);
    }

    updateTargetEffects(primary, extras = []) {
        const targets = [primary, ...extras];
        this.ensureTargetEffectSlots(targets.length);
        for (let i = 0; i < this.targetEffects.length; i++) {
            const slot = this.targetEffects[i];
            if (i >= targets.length) {
                this.stopTargetEffectAnimation(slot);
                continue;
            }
            const targetPoint = targets[i];
            if (!targetPoint) {
                this.stopTargetEffectAnimation(slot);
                continue;
            }
            slot.container.setPosition(targetPoint.x, targetPoint.y + TARGET_EFFECT_OFFSET_Y);
            slot.container.setVisible(true);
            this.startTargetEffectAnimation(slot);
        }
    }

    clearTargetEffects() {
        for (const slot of this.targetEffects) {
            this.stopTargetEffectAnimation(slot);
        }
    }

    playAppearanceAnimationIfEnabled() {
        if (!versionsConfig.playCharacterAppearanceAnimation) return;
        if (!this.spine?.animationState) return;
        const durationMs = this.getAnimationDurationMs("appearance");
        if (durationMs <= 0) return;
        this.isInAppearanceAnimation = true;
        this.appearanceTimerMs = durationMs - 3000;
        const track = this.spine.animationState.setAnimation(0, "appearance", false);
        track.timeScale = 1.25;
        this.spine.animationState.addAnimation(0, "idle", true, 0);
    }

    getAnimationDurationMs(animationName) {
        const animation = this.spine?.skeleton?.data?.findAnimation?.(animationName);
        if (!animation) return 0;
        return Math.max(0, animation.duration * 1000);
    }

    updateAppearanceState(delta) {
        if (!this.isInAppearanceAnimation) return;
        this.appearanceTimerMs -= delta;
        if (this.appearanceTimerMs > 0) return;
        this.appearanceTimerMs = 0;
        this.isInAppearanceAnimation = false;
    }

    drawLockLine(facingRight, from, primary, extras = []) {
        if (!this.lockLineRenderer) return;
        this.lockLineRenderer.draw({
            from,
            facingRight,
            primary,
            extras,
            getMuzzlePosition: (origin, isFacingRight) => this.getMuzzlePosition(origin, isFacingRight),
        });
    }

    clearLockLine() {
        this.lockLineRenderer?.clear();
        this.clearTargetEffects();
    }

    onRequestShoot({ facingRight, playAttackAnimation }) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spine.animationState) {
            this.spine.animationState.setAnimation(0, "attack_laser_gun_2", false);
            this.spine.animationState.addAnimation(0, "idle", true, 0);
        }
    }

    onAimStateChange(aiming) {
        if (!this.spine?.animationState || this.isInAppearanceAnimation) return;
        this.isAiming = aiming;
        this.spine.animationState.setAnimation(0, aiming ? "attack_laser_gun_1" : "idle", aiming);
        this.spine.skeleton.setSkinByName(aiming ? "default" : "laser_gun");
        if (this.weaponContainer) {
            this.weaponContainer.setVisible(aiming);
        }
        if (!aiming) {
            this.clearTargetEffects();
        }
    }

    onAimUpdate(aimData) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const { facingRight, from, primary, extras } = aimData;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        this.drawLockLine(facingRight, from, primary, extras);
        this.updateTargetEffects(primary, extras);

        if (!this.weaponContainer || !this.isAiming) return;
        const muzzle = this.getMuzzlePosition(from, facingRight);
        const directionAngle = Math.atan2((primary.y + TARGET_OFFSET_Y) - muzzle.y, primary.x - muzzle.x);
        const pivotOffsetX = facingRight ? WEAPON_PIVOT_OFFSET_X : -WEAPON_PIVOT_OFFSET_X;
        this.weaponContainer.setScale(
            facingRight ? -WEAPON_CONTAINER_SCALE : WEAPON_CONTAINER_SCALE,
            WEAPON_CONTAINER_SCALE
        );
        this.weaponContainer.setPosition(from.x + pivotOffsetX, from.y + WEAPON_PIVOT_OFFSET_Y);
        this.weaponContainer.setRotation(facingRight ? directionAngle : directionAngle + Math.PI);
    }

    getMuzzlePosition(from, facingRight) {
        return {
            x: from.x + (facingRight ? MUZZLE_OFFSET_X : -MUZZLE_OFFSET_X),
            y: from.y + MUZZLE_OFFSET_Y,
        };
    }

    getPosition() {
        if (!this.spine) return { x: this._x, y: this._y };
        return { x: this.spine.x, y: this.spine.y };
    }

    update(delta) {
        this.updateAppearanceState(delta);
        this.shooter.update(delta, this.getPosition(), !this.isInAppearanceAnimation);
    }

    destroy() {
        if (this.shooter) {
            this.shooter.destroy();
            this.shooter = null;
        }
        this.clearLockLine();
        if (this.lockLineRenderer) {
            this.lockLineRenderer.destroy();
            this.lockLineRenderer = null;
        }
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
        if (this.weaponContainer) {
            this.weaponContainer.destroy(true);
            this.weaponContainer = null;
            this.weaponSprite = null;
        }
        for (const slot of this.targetEffects) {
            this.stopTargetEffectAnimation(slot);
            slot.container?.destroy(true);
        }
        this.targetEffects.length = 0;
    }
}
