// -------------------------------------------------
// FlyingEnemy - Base class for flying enemies (bats, owls, etc.)
// -------------------------------------------------

import { Enemy } from "./Enemy.js";
import { gameConfig } from "../../../config/game-config.js";
import { versionsConfig } from "../../../config/game-config.js";
import { screenUtils } from "../../../utils/screen-utils.js";

export class FlyingEnemy extends Enemy {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.speed = versionsConfig.values?.enemies?.speed || 20;
        this.health = 500;
        this.xpValue = 8;
        this.damagePerHit = 1;
        this.canMove = true;
        this.isAttacking = false;
        this.hitFlashTimer = null;
    }

    /**
     * Get the skeleton key for this flying enemy
     * Must be implemented by subclass
     * @returns {string} Skeleton key
     */
    getSkeletonKey() {
        throw new Error("getSkeletonKey() must be implemented by subclass");
    }

    /**
     * Get the atlas key for this flying enemy
     * Must be implemented by subclass
     * @returns {string} Atlas key
     */
    getAtlasKey() {
        throw new Error("getAtlasKey() must be implemented by subclass");
    }

    /**
     * Get the white atlas key for this flying enemy
     * Must be implemented by subclass
     * @returns {string} White atlas key
     */
    getWhiteAtlasKey() {
        throw new Error("getWhiteAtlasKey() must be implemented by subclass");
    }

    create() {
        const scale = 0.45;

        this.spine = this.scene.spineManager.createSpineObject(this.x, this.y, this.getSkeletonKey(), this.getAtlasKey(), "walk", true);
        this.spine.setScale(scale);
        this.spine.setDepth(0.1);
        this.spine.setVisible(true);
        this.spine.skeleton.setSkinByName("color");
    }

    /** For compatibility with code that uses enemy.sprite (e.g. scene pause/resume, shooters). */
    get sprite() {
        return this.spine;
    }

    syncSpritePosition() {
        if (this.spine) {
            this.spine.setPosition(this.x, this.y);
        }
    }

    playAnimation(animationName, loop = false) {
        if (!this.isActive) {
            return;
        }
        if (this.spine && this.spine.animationState) {
            this.spine.animationState.setAnimation(0, animationName, loop);
        }
    }

    applyStun() {
        if (!this.isActive || !this.spine) {
            return;
        }

        super.applyStun();
        this.canMove = false;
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
        } else {
            this.health -= actualDamage;
        }

        this.showDamageEffects(damage, actualDamage, !wouldDie);

        if (!this.isActive || !this.spine) {
            return actualDamage;
        }

        this.spine.skeleton.setSkinByName("white");

        this.hitFlashTimer = this.scene.time.delayedCall(300, () => {
            if (this.isActive && this.spine) {
                this.spine.skeleton.setSkinByName("color");
            }
            this.hitFlashTimer = null;
        });

        return actualDamage;
    }

    /**
     * Start a death animation: mark dead, stop movement, play animation, destroy on complete.
     */
    startDeathAnimation(cause, animationName) {
        if (!this.isActive || !this.spine || this.isDying()) {
            return;
        }

        this.beginDeath(cause);
        this.canMove = false;
        this.isAttacking = false;
        this._deathAnimationName = animationName;

        if (this.spine.animationState) {
            const trackEntry = this.spine.animationState.setAnimation(0, animationName, false);
            if (trackEntry) {
                trackEntry.listener = {
                    complete: () => {
                        if (this.isActive) {
                            this.destroy();
                        }
                    },
                };
            }
        }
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

        this.startDeathAnimation("fire", "die_fire");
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
    }

    getDesignPosition() {
        return this.getPosition();
    }

    update(delta) {
        if (!this.isActive || !this.spine) {
            return;
        }

        if (this.isDying()) {
            if (this.spine && this.spine.animationState && this._deathAnimationName) {
                const currentTrack = this.spine.animationState.getCurrent(0);
                if (
                    currentTrack &&
                    currentTrack.animation &&
                    currentTrack.animation.name === this._deathAnimationName &&
                    currentTrack.trackTime >= currentTrack.animationEnd
                ) {
                    this.destroy();
                }
            }
            return;
        }

        if (this.isStunned) {
            this.stunTimer -= delta;
            this.canMove = false;

            if (this.stunTimer <= 0) {
                this.isStunned = false;
                this.stunTimer = 0;
                this.canMove = true;
                this.playAnimation("walk", true);
            }
        }

        if (!this.isStunned) {
            if (!this.isAttacking) {
                const designPos = this.getDesignPosition();
                if (designPos.y >= gameConfig.enemyAttackLineY) {
                    this.canMove = false;
                    this.isAttacking = true;
                    this.playAnimation("attack", true);
                }
            }

            if (this.canMove && !this.isStopped()) {
                const deltaSeconds = delta / 1000;
                const moveDistance = this.speed * deltaSeconds;

                if (gameConfig.enemiesMoveTowardBaseCenter) {
                    const baseCenterX = screenUtils.getDesignCenterX();
                    const baseCenterY = screenUtils.getDesignCenterY() + gameConfig.baseCenterYOffset;
                    const dx = baseCenterX - this.x;
                    const dy = baseCenterY - this.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist > 0) {
                        const step = Math.min(moveDistance, dist);
                        this.x += (dx / dist) * step;
                        this.y += (dy / dist) * step;
                        this.isFlipped = dx > 0;
                        this.applyFlip(this.isFlipped);
                    } else {
                        this.y += moveDistance;
                    }
                } else {
                    this.y += moveDistance;
                }
                this.syncSpritePosition();
            }
        }

        const viewportHeight = this.scene.cameras.main.height;
        if (this.y > viewportHeight + 100) {
            this.destroy();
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
