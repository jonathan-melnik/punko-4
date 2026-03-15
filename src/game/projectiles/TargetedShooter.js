// -------------------------------------------------
// TargetedShooter - Target-based magic shooting for Punko
// Picks closest/locked enemy, requests facing + attack animation via callback.
// -------------------------------------------------

import { MagicProjectile } from "./MagicProjectile.js";
import { versionsConfig } from "../../config/game-config.js";
import { getPunkoBaseDamage } from "../../config/damage-config.js";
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
        this.pendingDamageReservations = new Map();
        this.pendingShotTimeouts = new Set();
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

    getProjectileDamage() {
        return getPunkoBaseDamage();
    }

    addIncomingDamage(damageByEnemy, enemy, damage) {
        if (!enemy || !Number.isFinite(damage) || damage <= 0) return;
        const current = damageByEnemy.get(enemy) || 0;
        damageByEnemy.set(enemy, current + damage);
    }

    getIncomingDamageByEnemy() {
        const damageByEnemy = new Map();

        for (const projectile of this.projectiles) {
            if (!projectile?.isActive || projectile.hasHit) continue;
            const enemy = projectile.targetEnemy;
            if (!this.isTargetValid(enemy)) continue;
            this.addIncomingDamage(damageByEnemy, enemy, projectile.damage ?? this.getProjectileDamage());
        }

        for (const [enemy, pendingDamage] of this.pendingDamageReservations.entries()) {
            if (!this.isTargetValid(enemy)) continue;
            this.addIncomingDamage(damageByEnemy, enemy, pendingDamage);
        }

        return damageByEnemy;
    }

    isEnemyExpectedToDie(enemy, incomingDamageByEnemy) {
        if (!enemy) return false;
        const health = Number(enemy.health);
        if (!Number.isFinite(health)) return false;
        const incomingDamage = incomingDamageByEnemy.get(enemy) || 0;
        return incomingDamage >= health;
    }

    reservePendingDamage(enemy, damage) {
        if (!this.isTargetValid(enemy) || !Number.isFinite(damage) || damage <= 0) return;
        const current = this.pendingDamageReservations.get(enemy) || 0;
        this.pendingDamageReservations.set(enemy, current + damage);
    }

    releasePendingDamage(enemy, damage) {
        if (!enemy || !Number.isFinite(damage) || damage <= 0) return;
        const current = this.pendingDamageReservations.get(enemy) || 0;
        const next = current - damage;
        if (next > 0) {
            this.pendingDamageReservations.set(enemy, next);
            return;
        }
        this.pendingDamageReservations.delete(enemy);
    }

    pickFallbackClosest(originPosition, candidates) {
        let closest = null;
        let closestDistance = Infinity;
        candidates.forEach(enemy => {
            const distance = Math.hypot(enemy.spine.x - originPosition.x, enemy.spine.y - originPosition.y);
            if (distance < closestDistance) {
                closestDistance = distance;
                closest = enemy;
            }
        });
        return closest;
    }

    pickTargetThatNeedsDamage(originPosition, validCandidates, incomingDamageByEnemy) {
        const needsDamage = validCandidates.filter((enemy) => !this.isEnemyExpectedToDie(enemy, incomingDamageByEnemy));
        if (needsDamage.length === 0) return null;

        if (this.enemyManager?.pickPreferredTarget) {
            return this.enemyManager.pickPreferredTarget(originPosition, needsDamage, this, 0.75);
        }

        return this.pickFallbackClosest(originPosition, needsDamage);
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

        const incomingDamageByEnemy = this.getIncomingDamageByEnemy();
        let targetEnemy = null;
        if (
            this.currentTarget &&
            this.isTargetValid(this.currentTarget) &&
            !this.isEnemyExpectedToDie(this.currentTarget, incomingDamageByEnemy)
        ) {
            targetEnemy = this.currentTarget;
        } else {
            this.currentTarget = null;
            targetEnemy = this.pickTargetThatNeedsDamage(punkoPosition, valid, incomingDamageByEnemy);
            if (targetEnemy) this.currentTarget = targetEnemy;
        }

        if (!targetEnemy?.spine) {
            this.enemyManager.clearShooterTargets(this);
            return false;
        }
        this.reserveCurrentTarget();

        const shotDx = targetEnemy.spine.x - punkoPosition.x;
        const facingRight = shotDx >= 0;
        const shotDamage = this.getProjectileDamage();
        this.reservePendingDamage(targetEnemy, shotDamage);

        this.onRequestShoot({ facingRight, playAttackAnimation: true });

        const timeoutId = setTimeout(() => {
            this.pendingShotTimeouts.delete(timeoutId);
            this.releasePendingDamage(targetEnemy, shotDamage);
            if (this._destroyed) return;
            this.createProjectile(punkoPosition, targetEnemy);
        }, PROJECTILE_ANIMATION_DELAY_MS);
        this.pendingShotTimeouts.add(timeoutId);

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
        this.pendingShotTimeouts.forEach((timeoutId) => clearTimeout(timeoutId));
        this.pendingShotTimeouts.clear();
        this.pendingDamageReservations.clear();
        this.enemyManager.clearShooterTargets(this);
        this.projectiles.forEach((p) => p.destroy());
        this.projectiles = [];
    }
}
