// -------------------------------------------------
// Jack - Companion on the base next to Punko; lock-in 3s then piercing shot, red line while locking.
// -------------------------------------------------

import { SniperShooter } from "../../projectiles/SniperShooter.js";
import { eventBus, events } from "../../eventBus.js";
import { gameState } from "../../game-state.js";
import { CardId, getCardLevelConfig } from "../../../config/card-data.js";
import { versionsConfig } from "../../../config/game-config.js";
import { soundManager } from "../../../managers/sound-manager.js";

const LINE_WIDTH = 2;
const LINE_COLOR = 0xffff00;
const MUZZLE_OFFSET_X = 5;
const MUZZLE_OFFSET_Y = -20;
const TARGET_OFFSET_Y = -10;
const WEAPON_CONTAINER_DEPTH = 13;
const WEAPON_PIVOT_OFFSET_X = 10;
const WEAPON_PIVOT_OFFSET_Y = -22;
const WEAPON_LOCAL_X = 8;
const WEAPON_LOCAL_Y = 0;
const WEAPON_CONTAINER_SCALE = 0.2;
const WEAPON_ASSET_KEY = "jack-weapon-aim.png";
const FIRST_LOCK_DURATION_MS = 500;

export class Jack {
    constructor(scene, x, y, options = {}) {
        this.scene = scene;
        this._x = x;
        this._y = y;
        this.scale = 0.4;
        this.initialFacingRight = options.initialFacingRight ?? false;

        this.lineGraphics = this.scene.add.graphics();
        this.lineGraphics.setDepth(12);
        eventBus.emit(events.gameObject.created, this.lineGraphics, false);

        this.spine = this.scene.spineManager.createSpine(
            this._x,
            this._y,
            "jack-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.initialFacingRight ? -this.scale : this.scale, this.scale);
        this.spine.setDepth(12);
        this.spine.skeleton.setSkinByName("shotgun");
        this.isInAppearanceAnimation = false;
        this.appearanceTimerMs = 0;
        this.weaponContainer = null;
        this.weaponSprite = null;
        this.isAiming = false;
        this.hasCompletedFirstAttackCycle = false;
        this._appearanceEndedLogged = false;

        const enemyManager = this.scene.enemyManager;
        this.shooter = new SniperShooter(this.scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
            onAimStateChange: aiming => this.onAimStateChange(aiming),
            onAimUpdate: (facingRight, from, to) => this.onAimUpdate(facingRight, from, to),
            onClearLockLine: () => this.clearLockLine(),
            getMuzzlePosition: (from, facingRight) => this.getMuzzlePosition(from, facingRight),
            getIdleDurationMs: () => getCardLevelConfig(CardId.Jack, gameState.getCardLevel(CardId.Jack))?.idleDurationMs ?? 2000,
            getLockDurationMs: () => {
                const normalLockMs = getCardLevelConfig(CardId.Jack, gameState.getCardLevel(CardId.Jack))?.lockDurationMs ?? 3000;
                return this.hasCompletedFirstAttackCycle ? normalLockMs : Math.min(FIRST_LOCK_DURATION_MS, normalLockMs);
            },
            getShotCount: () => getCardLevelConfig(CardId.Jack, gameState.getCardLevel(CardId.Jack))?.shotCount ?? 1,
        });

        this.createAimingWeaponRig();
        this.playAppearanceAnimationIfEnabled();
    }

    createAimingWeaponRig() {
        const weaponFrame = this.scene.assets.findAtlasFrame(WEAPON_ASSET_KEY);
        if (!weaponFrame) {
            console.warn(`[Jack] Weapon frame not found: ${WEAPON_ASSET_KEY}`);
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
        this.appearanceTimerMs = durationMs - 4100;
        const track = this.spine.animationState.setAnimation(0, "appearance", false);
        this.spine.animationState.addAnimation(0, "idle", true, 0);
        track.timeScale = 1.25;
        setTimeout(() => soundManager.playSound("sfx/razor/appear-1"), 500)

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
        this._appearanceEndedLogged = true;
    }

    drawLockLine(facingRight, from, to) {
        if (!this.lineGraphics) return;
        this.lineGraphics.clear();
        this.lineGraphics.lineStyle(LINE_WIDTH, LINE_COLOR, 0.7);
        this.lineGraphics.beginPath();
        const muzzle = this.getMuzzlePosition(from, facingRight);
        this.lineGraphics.moveTo(muzzle.x, muzzle.y);
        this.lineGraphics.lineTo(to.x, to.y + TARGET_OFFSET_Y);
        this.lineGraphics.strokePath();
    }

    clearLockLine() {
        if (this.lineGraphics) this.lineGraphics.clear();
    }

    onRequestShoot({ facingRight, playAttackAnimation }) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spine.animationState) {
            if (!this.hasCompletedFirstAttackCycle) {
                this.hasCompletedFirstAttackCycle = true;
            }
            this.spine.animationState.setAnimation(0, "attack_laser_gun_2", false);
            this.spine.animationState.addAnimation(0, "idle", true, 0);
            soundManager.playSound("sfx/jack/shoot-2", { volume: 0.5 });
        }
    }

    onAimStateChange(aiming) {
        if (!this.spine?.animationState || this.isInAppearanceAnimation) return;
        this.isAiming = aiming;
        this.spine.animationState.setAnimation(0, aiming ? "attack_laser_gun_1" : "idle", aiming);
        this.spine.skeleton.setSkinByName(aiming ? "no_weapon" : "shotgun");
        if (this.weaponContainer) {
            this.weaponContainer.setVisible(aiming);
        }
    }

    onAimUpdate(facingRight, from, to) {
        if (!this.spine || this.isInAppearanceAnimation) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        this.drawLockLine(facingRight, from, to);

        if (!this.weaponContainer || !this.isAiming) return;
        const muzzle = this.getMuzzlePosition(from, facingRight);
        const directionAngle = Math.atan2((to.y + TARGET_OFFSET_Y) - muzzle.y, to.x - muzzle.x);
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
        if (!this.isInAppearanceAnimation && !this._appearanceEndedLogged) {
            this._appearanceEndedLogged = true;
        }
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
