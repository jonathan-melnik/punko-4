// -------------------------------------------------
// Alien - Companion on the base next to Punko; lock-in 3s then piercing shot, red line while locking.
// -------------------------------------------------

import { AlienChainShooter } from "../../projectiles/AlienChainShooter.js";
import { eventBus, events } from "../../eventBus.js";
import { gameState } from "../../game-state.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { versionsConfig } from "../../../config/game-config.js";
import { AlienLockLineRenderer } from "./AlienLockLineRenderer.js";
import { AlienLaserHitTargetEffect } from "./AlienLaserHitTargetEffect.js";
import { soundManager } from "../../../managers/sound-manager.js";

const LINE_WIDTH = 5;
const LINE_COLOR = 0x60ff00;
const MUZZLE_LOCAL_X = -40;
const MUZZLE_LOCAL_Y = -8;
const TARGET_OFFSET_Y = -10;
const ARC_CONTROL_BASE_OFFSET_Y = 20;
const ARC_CONTROL_SCALE_BY_DISTANCE = 0.15;
const ARC_SEGMENTS = 16;
const LOCK_LINE_DEPTH = 13;
const WEAPON_CONTAINER_DEPTH = 13;
const WEAPON_PIVOT_OFFSET_X = 10;
const WEAPON_PIVOT_OFFSET_Y = -22;
const WEAPON_LOCAL_X = 8;
const WEAPON_LOCAL_Y = 0;
const WEAPON_CONTAINER_SCALE = 0.2;
const WEAPON_ASSET_KEY = "alien-weapon-aim.png";
const TARGET_EFFECT_DEPTH = 14;
const TARGET_EFFECT_OFFSET_Y = -10;
const TARGET_EFFECT_RANDOMIZE_FRAMES = true;
const TARGETING_LOOP_SFX_KEY = "sfx/alien/shoot-1";

export class Alien {
    constructor(scene, x, y, options = {}) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.4;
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
        this.lockedTargets = [];
        this.whitenedLockTargets = new Set();
        this.targetEffectRenderer = new AlienLaserHitTargetEffect(this.scene, {
            depth: TARGET_EFFECT_DEPTH,
            offsetY: TARGET_EFFECT_OFFSET_Y,
            randomizeFrames: options.targetEffectRandomizeFrames ?? TARGET_EFFECT_RANDOMIZE_FRAMES,
        });
        this.muzzleEffectRenderer = new AlienLaserHitTargetEffect(this.scene, {
            depth: TARGET_EFFECT_DEPTH,
            offsetY: 0,
            scale: 0.35,
            randomizeFrames: options.targetEffectRandomizeFrames ?? TARGET_EFFECT_RANDOMIZE_FRAMES,
        });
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
            onLockingTargetsUpdate: targets => this.onLockingTargetsUpdate(targets),
            getIdleDurationMs: () => getCardLevelConfig(CardId.Alien, gameState.getCardLevel(CardId.Alien))?.idleDurationMs ?? 2000,
            getLockDurationMs: () => getCardLevelConfig(CardId.Alien, gameState.getCardLevel(CardId.Alien))?.lockDurationMs ?? 500,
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

    updateTargetEffects(primary, extras = []) {
        this.targetEffectRenderer?.showTargets(primary, extras);
    }

    updateMuzzleEffect(muzzlePosition) {
        this.muzzleEffectRenderer?.showTargets(muzzlePosition);
    }

    clearTargetEffects() {
        this.targetEffectRenderer?.clear();
        this.muzzleEffectRenderer?.clear();
    }

    setTargetEffectRandomizeFrames(enabled) {
        this.targetEffectRenderer?.setRandomizeFrames(enabled);
        this.muzzleEffectRenderer?.setRandomizeFrames(enabled);
    }

    playAppearanceAnimationIfEnabled() {
        if (!versionsConfig.playCharacterAppearanceAnimation) return;
        if (!this.spine?.animationState) return;
        const durationMs = this.getAnimationDurationMs("appearance");
        if (durationMs <= 0) return;
        this.isInAppearanceAnimation = true;
        this.appearanceTimerMs = durationMs - 4500;
        const track = this.spine.animationState.setAnimation(0, "appearance", false);
        track.timeScale = 1.25;
        this.spine.animationState.addAnimation(0, "idle", true, 0);
        setTimeout(() => soundManager.playSound("sfx/razor/appear-1"), 500)
        setTimeout(() => soundManager.playSound("sfx/alien/appear-2"), 2000)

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

    onLockingTargetsUpdate(targets = []) {
        this.lockedTargets = targets.filter((target) => target?.isActive && !target?.isDead && target?.spine);
        this.updateWhitenedLockTargets(this.lockedTargets);
    }

    updateWhitenedLockTargets(targets = []) {
        const nextTargets = new Set(targets);
        for (const target of this.whitenedLockTargets) {
            if (nextTargets.has(target)) continue;
            this.setTargetLockWhitened(target, false);
            this.whitenedLockTargets.delete(target);
        }
        for (const target of nextTargets) {
            if (this.whitenedLockTargets.has(target)) continue;
            this.setTargetLockWhitened(target, true);
            this.whitenedLockTargets.add(target);
        }
    }

    clearWhitenedLockTargets() {
        for (const target of this.whitenedLockTargets) {
            this.setTargetLockWhitened(target, false);
        }
        this.whitenedLockTargets.clear();
    }

    setTargetLockWhitened(target, enabled) {
        const skeleton = target?.spine?.skeleton;
        if (!skeleton) return;
        if (enabled) {
            if (typeof target.setWhiteSkin === "function") {
                target.setWhiteSkin();
                return;
            }
            const whiteSkinName = target.hasHat ? "HatWhite" : "white";
            if (skeleton?.data?.findSkin?.(whiteSkinName)) {
                skeleton.setSkinByName(whiteSkinName);
            }
            return;
        }

        if (typeof target.setColorSkin === "function") {
            target.setColorSkin();
            return;
        }
        const colorSkinName = target.hasHat ? "Hat" : "color";
        if (skeleton?.data?.findSkin?.(colorSkinName)) {
            skeleton.setSkinByName(colorSkinName);
        }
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
        if (aiming) {
            soundManager.playLoopSound(TARGETING_LOOP_SFX_KEY, { volume: 0.2 });
        } else {
            soundManager.stopLoopSound(TARGETING_LOOP_SFX_KEY);
        }
        if (this.weaponContainer) {
            this.weaponContainer.setVisible(aiming);
        }
        if (!aiming) {
            this.clearTargetEffects();
            this.onLockingTargetsUpdate([]);
            this.clearWhitenedLockTargets();
        }
    }

    onAimUpdate(aimData) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const { facingRight, from, primary, extras } = aimData;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (this.weaponContainer && this.isAiming) {
            this.updateWeaponRigTransform(from, primary, facingRight);
        }
        const muzzle = this.getMuzzlePosition(from, facingRight);
        this.drawLockLine(facingRight, from, primary, extras);
        this.updateTargetEffects(primary, extras);
        this.updateMuzzleEffect(muzzle);
    }

    updateWeaponRigTransform(from, primary, facingRight) {
        if (!this.weaponContainer) return;
        const pivotOffsetX = facingRight ? WEAPON_PIVOT_OFFSET_X : -WEAPON_PIVOT_OFFSET_X;
        const pivotX = from.x + pivotOffsetX;
        const pivotY = from.y + WEAPON_PIVOT_OFFSET_Y;
        const directionAngle = Math.atan2((primary.y + TARGET_OFFSET_Y) - pivotY, primary.x - pivotX);
        this.weaponContainer.setScale(
            facingRight ? -WEAPON_CONTAINER_SCALE : WEAPON_CONTAINER_SCALE,
            WEAPON_CONTAINER_SCALE
        );
        this.weaponContainer.setPosition(pivotX, pivotY);
        this.weaponContainer.setRotation(facingRight ? directionAngle : directionAngle + Math.PI);
    }

    getMuzzlePosition(from, facingRight) {
        if (!this.weaponContainer) return null;
        const worldMatrix = this.weaponContainer.getWorldTransformMatrix();
        const worldPoint = worldMatrix.transformPoint(MUZZLE_LOCAL_X, MUZZLE_LOCAL_Y);
        if (Number.isFinite(worldPoint?.x) && Number.isFinite(worldPoint?.y)) {
            return {
                x: worldPoint.x,
                y: worldPoint.y,
            };
        }
    }

    getPosition() {
        if (!this.spine) return { x: this._x, y: this._y };
        return { x: this.spine.x, y: this.spine.y };
    }

    update(delta) {
        this.updateAppearanceState(delta);
        this.shooter.update(delta, this.getPosition(), !this.isInAppearanceAnimation);
    }

    restartTargetingImmediatelyIfLocking() {
        if (!this.shooter) return false;
        return this.shooter.restartLockImmediately(this.getPosition());
    }

    destroy() {
        soundManager.stopLoopSound(TARGETING_LOOP_SFX_KEY);
        if (this.shooter) {
            this.shooter.destroy();
            this.shooter = null;
        }
        this.clearWhitenedLockTargets();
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
        if (this.targetEffectRenderer) {
            this.targetEffectRenderer.destroy();
            this.targetEffectRenderer = null;
        }
        if (this.muzzleEffectRenderer) {
            this.muzzleEffectRenderer.destroy();
            this.muzzleEffectRenderer = null;
        }
    }
}
