// -------------------------------------------------
// Alien - Companion on the base next to Punko; lock-in 3s then piercing shot, red line while locking.
// -------------------------------------------------

import { AlienChainShooter } from "../../projectiles/AlienChainShooter.js";
import { eventBus, events } from "../../eventBus.js";
import { gameState } from "../../game-state.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { versionsConfig } from "../../../config/game-config.js";

const LINE_WIDTH = 2;
const LINE_COLOR = 0xff0000;
const MUZZLE_OFFSET_X = 5;
const MUZZLE_OFFSET_Y = -20;
const TARGET_OFFSET_Y = -10;
const ARC_CONTROL_BASE_OFFSET_Y = 20;
const ARC_CONTROL_SCALE_BY_DISTANCE = 0.15;
const ARC_SEGMENTS = 16;
const WEAPON_CONTAINER_DEPTH = 13;
const WEAPON_PIVOT_OFFSET_X = 10;
const WEAPON_PIVOT_OFFSET_Y = -22;
const WEAPON_LOCAL_X = 8;
const WEAPON_LOCAL_Y = 0;
const WEAPON_CONTAINER_SCALE = 0.2;
const WEAPON_ASSET_KEY = "alien-weapon-aim.png";

export class Alien {
    constructor(scene, x, y, options = {}) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.1;
        this.initialFacingRight = options.initialFacingRight ?? false;

        this.lineGraphics = this.scene.add.graphics();
        this.lineGraphics.setDepth(12);
        eventBus.emit(events.gameObject.created, this.lineGraphics, false);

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

    playAppearanceAnimationIfEnabled() {
        if (!versionsConfig.playCharacterAppearanceAnimation) return;
        if (!this.spine?.animationState) return;
        const durationMs = this.getAnimationDurationMs("appearance");
        if (durationMs <= 0) return;
        this.isInAppearanceAnimation = true;
        this.appearanceTimerMs = durationMs - 3000;
        this.spine.animationState.setAnimation(0, "appearance", false);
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
        if (!this.lineGraphics) return;
        this.lineGraphics.clear();
        this.lineGraphics.lineStyle(LINE_WIDTH, LINE_COLOR, 1);

        const muzzle = this.getMuzzlePosition(from, facingRight);
        const primaryPoint = { x: primary.x, y: primary.y + TARGET_OFFSET_Y };
        const control = this.getArcControlPoint(muzzle, primaryPoint);

        this.lineGraphics.beginPath();
        this.lineGraphics.moveTo(muzzle.x, muzzle.y);
        this.drawQuadraticArc(muzzle, control, primaryPoint);

        for (const extra of extras) {
            const extraPoint = { x: extra.x, y: extra.y + TARGET_OFFSET_Y };
            this.lineGraphics.moveTo(primaryPoint.x, primaryPoint.y);
            this.lineGraphics.lineTo(extraPoint.x, extraPoint.y);
        }

        this.lineGraphics.strokePath();
    }

    drawQuadraticArc(start, control, end) {
        for (let i = 1; i <= ARC_SEGMENTS; i++) {
            const t = i / ARC_SEGMENTS;
            const inv = 1 - t;
            const x = (inv * inv * start.x) + (2 * inv * t * control.x) + (t * t * end.x);
            const y = (inv * inv * start.y) + (2 * inv * t * control.y) + (t * t * end.y);
            this.lineGraphics.lineTo(x, y);
        }
    }

    getArcControlPoint(start, end) {
        const midX = (start.x + end.x) * 0.5;
        const midY = (start.y + end.y) * 0.5;
        const distance = Math.hypot(end.x - start.x, end.y - start.y);
        const lift = ARC_CONTROL_BASE_OFFSET_Y + (distance * ARC_CONTROL_SCALE_BY_DISTANCE);
        return { x: midX, y: midY - lift };
    }

    clearLockLine() {
        if (this.lineGraphics) this.lineGraphics.clear();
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
    }

    onAimUpdate(aimData) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const { facingRight, from, primary, extras } = aimData;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        this.drawLockLine(facingRight, from, primary, extras);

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
        if (this.lineGraphics) {
            this.lineGraphics.destroy();
            this.lineGraphics = null;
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
    }
}
