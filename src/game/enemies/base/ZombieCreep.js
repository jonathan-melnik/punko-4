// -------------------------------------------------
// ZombieCreep - Base class for zombie creeps with gravestone spawn and white sprite support
// -------------------------------------------------

import { BaseZombieMinion } from "./BaseZombieMinion.js";

export class ZombieCreep extends BaseZombieMinion {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.xpValue = 10;
        this.damagePerHit = 1;
        this.hitFlashTimer = null;
        this.isFlipped = false;
        this.health = 500;
        this.hitRadius = 10;
    }

    getGravestoneAnimationName() {
        return "appearance_front";
    }

    getDefaultAnimation() {
        return "walk";
    }

    getSkeletonKey() {
        throw new Error("getSkeletonKey() must be implemented by subclass");
    }

    getAtlasKey() {
        throw new Error("getAtlasKey() must be implemented by subclass");
    }

    getWhiteAtlasKey() {
        throw new Error("getWhiteAtlasKey() must be implemented by subclass");
    }

    create() {
        const scale = 0.45;
        const defaultAnimation = this.getDefaultAnimation();

        this.spine = this.scene.spineManager.createSpine(
            this.x,
            this.y,
            this.getSkeletonKey(),
            this.getAtlasKey(),
            defaultAnimation,
            true
        );
        this.randomizeAnimationPhase(defaultAnimation);
        this.spine.setScale(scale);
        this.scene.enemyLayer.add(this.spine);
        this.spine.setVisible(true);
        this.spine.skeleton.setSkinByName("color");

        if (Math.random() < 0.5) {
            this.applyFlip(true);
        }
    }

    updateSlowSkinState() {
        if (!this.spine || this.hitFlashTimer) {
            return;
        }

        const skinName = this.isSlowed() ? "frozen" : "color";
        this.spine.skeleton.setSkinByName(skinName);
    }

    onHit(damage) {
        if (!this.isActive || !this.spine) {
            return 0;
        }

        if (this.isDying()) {
            return 0;
        }

        const actualDamage = Math.min(damage, this.health);
        const wouldDie = this.health - actualDamage <= 0;

        if (wouldDie) {
            this.health = 0;
            this.dieNormally();
        }

        this.health -= actualDamage;

        this.showDamageEffects(damage, actualDamage);

        if (!this.isActive || !this.spine) {
            return actualDamage;
        }

        this.spine.skeleton.setSkinByName("white");
        this.hitFlashTimer = this.scene.time.delayedCall(300, () => {
            if (this.isActive && this.spine) {
                this.hitFlashTimer = null;
                this.updateSlowSkinState();
                return;
            }
            this.hitFlashTimer = null;
        });

        return actualDamage;
    }

    dieNormally() {
        if (!this.isActive || !this.spine || this.isDying()) {
            return;
        }

        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.setVisible(true);
        }

        this.startDeathAnimation("normal", "die_normal");
        this.applyFlip(this.isFlipped);
    }

    dieFromElectricity() {
        if (!this.isActive || !this.spine || this.isDying()) {
            return;
        }

        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.setVisible(true);
        }

        super.dieFromElectricity();
    }

    dieFromFire() {
        if (!this.isActive || !this.spine || this.isDying()) {
            return;
        }

        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.setVisible(true);
        }

        super.dieFromFire();
    }

    update(delta) {
        if (!this.isActive || !this.spine) {
            return;
        }

        this.updateSlowSkinState();
        this.applyFlip(this.isFlipped);
        super.update(delta);

        // hack for gravestone animation because its flipped
        if (this.flipNextUpdate > 0) {
            this.flipNextUpdate--;
            if (this.flipNextUpdate == 0) {
                this.applyFlip(!this.isFlipped);
            }
        }
    }

    destroy() {
        if (this.hitFlashTimer) {
            this.scene.time.removeEvent(this.hitFlashTimer);
            this.hitFlashTimer = null;
        }

        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }

        this.isActive = false;
    }
}
