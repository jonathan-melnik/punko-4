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

        this.scene = scene;
        this.enemyManager = enemyManager;

        this.spine = scene.spineManager.createSpineObject(punkoX, punkoY, "punko-data", "all-atlas", "idle", true);
        this.spine.setScale(this.scale);
        this.spine.setDepth(12);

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
        if (!this.spine) return;
        const scale = this.scale;
        this.spine.setScale(facingRight ? -scale : scale, scale);
        if (playAttackAnimation && this.spine.animationState) {
            const attackName = "attack_" + (versionsConfig.punkoWeapon === "normal" ? "crystal_staff" : versionsConfig.punkoWeapon);
            this.spine.animationState.setAnimation(0, attackName, false);
            this.spine.animationState.addAnimation(0, "idle", true, 0);
        }
    }

    /**
     * Apply the normal skin on top of the default skin
     */
    applyPunkoWeaponSkin() {
        if (!this.spine || !this.spine.skeleton) return;

        try {
            const skeleton = this.spine.skeleton;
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
                this.spine.skeleton.setSkinByName("normal");
            } catch (fallbackError) {
                console.warn("Fallback skin application also failed:", fallbackError);
            }
        }
    }

    getPosition() {
        if (!this.spine) return { x: 0, y: 0 };
        return { x: this.spine.x, y: this.spine.y };
    }

    playDieAnimation() {
        this.shootingEnabled = false;
        if (this.spine?.animationState) {
            this.spine.animationState.setAnimation(0, "die", false);
        }
    }

    playDamagedAnimation() {
        if (!this.spine?.animationState || this.isDead) return;
        this.spine.animationState.setAnimation(0, "damaged", false);
        this.spine.animationState.addAnimation(0, "idle", true, 0);
    }

    playLevelUpAnimation() {
        if (!this.spine?.animationState || this.isDead) return;
        this.spine.animationState.setAnimation(0, "level_up", false);
        this.spine.animationState.addAnimation(0, "idle", true, 0);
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
