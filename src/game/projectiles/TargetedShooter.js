// -------------------------------------------------
// TargetedShooter - Target-based magic shooting for Punko
// Picks closest/locked enemy, requests facing + attack animation via callback.
// -------------------------------------------------

import { MagicProjectile } from "./MagicProjectile.js";
import { versionsConfig } from "../../config/game-config.js";
import { screenUtils } from "../../utils/screen-utils.js";

const PROJECTILE_OFFSET = { x: 0, y: 0 };
const PROJECTILE_ANIMATION_DELAY_MS = 50;
const COOLDOWN_MS_DEFAULT = versionsConfig.values?.punko?.cooldowns?.normal || 1000;

export class TargetedShooter {
    constructor(scene, enemyManager, callbacks = {}) {
        this.scene = scene;
        this.enemyManager = enemyManager;
        this.onRequestShoot = callbacks.onRequestShoot || (() => { });
        this.getCooldownMs = callbacks.getCooldownMs || (() => null);

        this.currentTarget = null;
        this.shootTimer = 0;
        this.projectiles = [];
        this._destroyed = false;
    }

    isTargetValid(target) {
        const xInsideScreen = target.spine.x > 0 && target.spine.x < screenUtils.getViewportRightInDesign();
        const yInsideScreen = target.spine.y > 100 && target.spine.y < screenUtils.getViewportBottomInDesign();
        if (!xInsideScreen || !yInsideScreen) return false;
        return !!(target && target.spine && !target.isDead && target.isActive);
    }

    reserveCurrentTarget() {
        if (!this.enemyManager?.setShooterTargets) return;
        if (this.currentTarget && this.isTargetValid(this.currentTarget)) {
            this.enemyManager.setShooterTargets(this, [this.currentTarget]);
        } else {
            this.enemyManager.clearShooterTargets(this);
        }
    }

    /**
     * Try to shoot at the current/locked target or closest enemy.
     * @param {{ x: number, y: number }} punkoPosition
     * @returns {boolean} true if a shot was fired
     */
    tryShoot(punkoPosition) {
        const enemies = this.enemyManager.getEnemies();
        const valid = enemies.filter(e => e && e.spine && !e.isDead && e.isActive);
        if (valid.length === 0) {
            this.currentTarget = null;
            this.enemyManager.clearShooterTargets(this);
            return false;
        }

        let targetEnemy = null;
        if (this.currentTarget && this.isTargetValid(this.currentTarget)) {
            targetEnemy = this.currentTarget;
        } else {
            this.currentTarget = null;
            if (this.enemyManager?.pickPreferredTarget) {
                targetEnemy = this.enemyManager.pickPreferredTarget(punkoPosition, valid, this, 0.75);
            } else {
                let closestDistance = Infinity;
                valid.forEach(enemy => {
                    const distance = Math.hypot(enemy.spine.x - punkoPosition.x, enemy.spine.y - punkoPosition.y);
                    if (distance < closestDistance) {
                        closestDistance = distance;
                        targetEnemy = enemy;
                    }
                });
            }
            if (targetEnemy) this.currentTarget = targetEnemy;
        }

        if (!targetEnemy?.spine) return false;
        this.reserveCurrentTarget();

        const shotDx = targetEnemy.spine.x - punkoPosition.x;
        const facingRight = shotDx >= 0;

        this.onRequestShoot({ facingRight, playAttackAnimation: true });

        setTimeout(() => {
            if (this._destroyed) return;
            this.createProjectile(punkoPosition, targetEnemy);
        }, PROJECTILE_ANIMATION_DELAY_MS);

        return true;
    }

    /**
     * @param {{ x: number, y: number }} punkoPosition
     * @param {object} targetEnemy
     */
    createProjectile(punkoPosition, targetEnemy) {
        const projectile = new MagicProjectile(
            this.scene,
            punkoPosition.x + PROJECTILE_OFFSET.x,
            punkoPosition.y + PROJECTILE_OFFSET.y,
            targetEnemy
        );
        projectile.create();
        this.projectiles.push(projectile);
    }

    getCooldown() {
        const callbackCooldown = this.getCooldownMs();
        if (Number.isFinite(callbackCooldown) && callbackCooldown > 0) {
            return callbackCooldown;
        }
        return versionsConfig.values?.punko?.cooldowns?.normal || COOLDOWN_MS_DEFAULT;
    }

    /**
     * @param {number} delta - Time delta in milliseconds
     * @param {{ x: number, y: number }} punkoPosition
     * @param {boolean} shootingEnabled
     */
    update(delta, punkoPosition, shootingEnabled) {
        if (shootingEnabled) {
            const enemies = this.enemyManager.getEnemies();
            if (enemies.length > 0) {
                this.shootTimer += delta;
                const cooldown = this.getCooldown();
                if (this.shootTimer >= cooldown) {
                    this.tryShoot(punkoPosition);
                    this.shootTimer = 0;
                }
            } else {
                this.shootTimer = 0;
            }
        }

        this.projectiles.forEach((p) => {
            if (p.isActive) p.update(delta);
        });
        this.projectiles = this.projectiles.filter((p) => !p.shouldRemove());
    }

    destroy() {
        this._destroyed = true;
        this.enemyManager.clearShooterTargets(this);
        this.projectiles.forEach((p) => p.destroy());
        this.projectiles = [];
    }
}
