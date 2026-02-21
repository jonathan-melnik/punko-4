// -------------------------------------------------
// TargetedShooter - Target-based shooting: pick closest/locked enemy, one projectile per shot.
// Owns projectiles and weapon config. Requests facing + attack animation via callback.
// -------------------------------------------------

import { MagicProjectile } from "./MagicProjectile.js";
import { ShotgunProjectile } from "./ShotgunProjectile.js";
import { PunkoWeapon } from "../../config/enums.js";
import { versionsConfig } from "../../config/game-config.js";

export class TargetedShooter {
    constructor(scene, enemyManager, callbacks = {}) {
        this.scene = scene;
        this.enemyManager = enemyManager;
        this.onRequestShoot = callbacks.onRequestShoot || (() => {});

        this.currentTarget = null;
        this.shootTimer = 0;
        this.projectiles = [];
        this._destroyed = false;
    }

    /**
     * Try to shoot at a target. Picks closest or locked enemy, requests animation via callback, spawns projectile after delay.
     * @param {{ x: number, y: number }} punkoPosition
     * @returns {boolean} true if a shot was fired
     */
    tryShoot(punkoPosition) {
        const enemies = this.enemyManager.getEnemies();
        if (enemies.length === 0) {
            this.currentTarget = null;
            return false;
        }

        let targetZombie = null;
        if (this.currentTarget && this.currentTarget.isActive && !this.currentTarget.isDead && this.currentTarget.sprite) {
            targetZombie = this.currentTarget;
        } else {
            this.currentTarget = null;
            let closestEnemy = null;
            let closestDistance = Infinity;

            enemies.forEach(enemy => {
                if (!enemy || !enemy.sprite || enemy.isDead) return;
                const dx = enemy.sprite.x - punkoPosition.x;
                const dy = enemy.sprite.y - punkoPosition.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestEnemy = enemy;
                }
            });

            if (closestEnemy) {
                targetZombie = closestEnemy;
                this.currentTarget = closestEnemy;
            }
        }

        if (!targetZombie || !targetZombie.sprite) return false;

        const shotDx = targetZombie.sprite.x - punkoPosition.x;
        const facingRight = shotDx >= 0;
        const delay = this.getWeaponProjectileAnimationDelay(versionsConfig.punkoWeapon);

        this.onRequestShoot({ facingRight, playAttackAnimation: true });

        setTimeout(() => {
            if (this._destroyed) return;
            this.createProjectile(punkoPosition, facingRight, targetZombie);
        }, delay);

        return true;
    }

    createProjectile(punkoPosition, facingRight, targetZombie) {
        const offset = this.getWeaponProjectileOffset(versionsConfig.punkoWeapon, facingRight);
        const ProjectileClass = this.getProjectileClass(versionsConfig.punkoWeapon);
        const projectile = new ProjectileClass(
            this.scene,
            punkoPosition.x + offset.x,
            punkoPosition.y + offset.y,
            targetZombie
        );
        projectile.create();
        this.projectiles.push(projectile);
    }

    getProjectileClass(weaponType) {
        switch (weaponType) {
            case PunkoWeapon.normal:
                return MagicProjectile;
            case PunkoWeapon.shotgun:
                return ShotgunProjectile;
            default:
                return MagicProjectile;
        }
    }

    getWeaponProjectileOffset(weaponType, facingRight = false) {
        let offset;
        switch (weaponType) {
            case PunkoWeapon.normal:
                offset = { x: 0, y: 0 };
                break;
            case PunkoWeapon.shotgun:
                offset = { x: -2, y: -35 };
                break;
            default:
                offset = { x: 0, y: 0 };
        }
        if (facingRight) {
            offset = { x: -offset.x, y: offset.y };
        }
        return offset;
    }

    getWeaponProjectileAnimationDelay(weaponType) {
        switch (weaponType) {
            case PunkoWeapon.normal:
                return 50;
            case PunkoWeapon.shotgun:
                return 105;
            default:
                return 0;
        }
    }

    getWeaponCooldown(weaponType) {
        switch (weaponType) {
            case PunkoWeapon.normal:
                return versionsConfig.values?.punko?.cooldowns?.normal || 1000;
            case PunkoWeapon.shotgun:
                return versionsConfig.values?.punko?.cooldowns?.shotgun || 1000;
            default:
                return versionsConfig.values?.punko?.cooldowns?.normal || 1000;
        }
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
                const cooldown = this.getWeaponCooldown(versionsConfig.punkoWeapon);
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
        this.projectiles.forEach((p) => p.destroy());
        this.projectiles = [];
    }
}
