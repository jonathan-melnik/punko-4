// -------------------------------------------------
// Punko - Player character that shoots at zombies
// Delegates shooting to TargetedShooter or CollisionShooter based on config.
// -------------------------------------------------

import { versionsConfig } from "../../config/game-config.js";
import { TargetedShooter } from "./TargetedShooter.js";
import { CollisionShooter } from "./CollisionShooter.js";

export class Punko {
    constructor(scene, enemyManager) {
        this.scale = 0.4;
        // Position in design coordinates (180, 537)
        const punkoX = 180;
        const punkoY = 537;
        const punkoSpine = scene.spineManager.createSpineObject(punkoX, punkoY, "punko-data", "all-atlas", "idle", true);
        punkoSpine.setScale(this.scale);
        punkoSpine.setDepth(12);

        this.scene = scene;
        this.spineObject = punkoSpine;
        this.enemyManager = enemyManager;
        this.shootingEnabled = true;
        this.isDead = false;

        this.targetedShooter = new TargetedShooter(scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
        });
        this.collisionShooter = new CollisionShooter(scene, enemyManager, {
            onRequestShoot: opts => this.onRequestShoot(opts),
        });
        this.activeShooter = versionsConfig.useCollisionShooting ? this.collisionShooter : this.targetedShooter;

        this.applyPunkoWeaponSkin();
    }

    /**
     * Called by shooters when they want to fire: set facing and play attack animation.
     */
    onRequestShoot({ facingRight, playAttackAnimation }) {
        if (!this.spineObject) return;
        const scale = this.scale;
        this.spineObject.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spineObject.animationState) {
            const attackName = "attack_" + (versionsConfig.punkoWeapon === "normal" ? "crystal_staff" : versionsConfig.punkoWeapon);
            this.spineObject.animationState.setAnimation(0, attackName, false);
            this.spineObject.animationState.addAnimation(0, "idle", true, 0);
        }
    }

    /**
     * Apply the normal skin on top of the default skin
     */
    applyPunkoWeaponSkin() {
        if (!this.spineObject || !this.spineObject.skeleton) return;

        try {
            const skeleton = this.spineObject.skeleton;
            const skeletonData = skeleton.data;
            const punkoWeaponSkin = skeletonData.findSkin(versionsConfig.punkoWeapon);

            if (!punkoWeaponSkin) {
                console.warn(versionsConfig.punkoWeapon + " skin not found in skeleton data");
                return;
            }

            skeleton.setSkinByName(versionsConfig.punkoWeapon);
            skeleton.setSlotsToSetupPose();
        } catch (error) {
            console.warn("Failed to apply " + versionsConfig.punkoWeapon + " skin:", error);
            try {
                this.spineObject.skeleton.setSkinByName("normal");
            } catch (fallbackError) {
                console.warn("Fallback skin application also failed:", fallbackError);
            }
        }
    }

    getPosition() {
        if (!this.spineObject) return { x: 0, y: 0 };
        return { x: this.spineObject.x, y: this.spineObject.y };
    }

    playDieAnimation() {
        this.shootingEnabled = false;
        if (this.spineObject?.animationState) {
            this.spineObject.animationState.setAnimation(0, "die", false);
        }
    }

    playDamagedAnimation() {
        if (!this.spineObject?.animationState || this.isDead) return;
        this.spineObject.animationState.setAnimation(0, "damaged", false);
        this.spineObject.animationState.addAnimation(0, "idle", true, 0);
    }

    playLevelUpAnimation() {
        if (!this.spineObject?.animationState || this.isDead) return;
        this.spineObject.animationState.setAnimation(0, "level_up", false);
        this.spineObject.animationState.addAnimation(0, "idle", true, 0);
    }

    update(delta) {
        if (this.isDead) return;

        const punkoPosition = this.getPosition();
        this.activeShooter.update(delta, punkoPosition, this.shootingEnabled);
    }

    destroy() {
        this.targetedShooter.destroy();
        this.collisionShooter.destroy();
    }
}
