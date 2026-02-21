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
        this.onRequestShoot = callbacks.onRequestShoot || (() => { });
        /** If set, use this instead of versionsConfig.punkoWeapon (e.g. for companions like Razor). */
        this.weaponType = callbacks.weaponType ?? versionsConfig.punkoWeapon;
        /** Optional. When set, projectiles spawn at this position instead of position + weapon offset (e.g. muzzle). */
        this.getProjectileOrigin = callbacks.getProjectileOrigin || null;
        /** Number of shots per volley (1–4). Only applies when using MagicProjectile; each shot gets a symmetric arc. */
        this.volleyCount = Math.max(1, Math.min(4, callbacks.volleyCount ?? 1));

        this.currentTarget = null;
        this.shootTimer = 0;
        this.projectiles = [];
        this._destroyed = false;
    }

    /**
     * Try to shoot at target(s). Picks closest enemy (or locked); when volleyCount > 1, picks up to volleyCount closest enemies (one per shot).
     * @param {{ x: number, y: number }} punkoPosition
     * @returns {boolean} true if a shot was fired
     */
    tryShoot(punkoPosition) {
        const enemies = this.enemyManager.getEnemies();
        const valid = enemies.filter(e => e && e.spine && !e.isDead && e.isActive);
        if (valid.length === 0) {
            this.currentTarget = null;
            return false;
        }

        const useVolley = this.volleyCount > 1 && this.weaponType === PunkoWeapon.normal;
        let targets;

        if (useVolley) {
            const byDistance = [...valid].sort((a, b) => {
                const da = Math.hypot(a.spine.x - punkoPosition.x, a.spine.y - punkoPosition.y);
                const db = Math.hypot(b.spine.x - punkoPosition.x, b.spine.y - punkoPosition.y);
                return da - db;
            });
            targets = byDistance.slice(0, this.volleyCount);
        } else {
            let targetZombie = null;
            if (this.currentTarget && this.currentTarget.isActive && !this.currentTarget.isDead && this.currentTarget.spine) {
                targetZombie = this.currentTarget;
            } else {
                this.currentTarget = null;
                let closestDistance = Infinity;
                valid.forEach(enemy => {
                    const distance = Math.hypot(enemy.spine.x - punkoPosition.x, enemy.spine.y - punkoPosition.y);
                    if (distance < closestDistance) {
                        closestDistance = distance;
                        targetZombie = enemy;
                    }
                });
                if (targetZombie) this.currentTarget = targetZombie;
            }
            if (!targetZombie) return false;
            targets = [targetZombie];
        }

        const firstTarget = targets[0];
        if (!firstTarget?.spine) return false;

        const shotDx = firstTarget.spine.x - punkoPosition.x;
        const facingRight = shotDx >= 0;
        const delay = this.getWeaponProjectileAnimationDelay(this.weaponType);

        this.onRequestShoot({ facingRight, playAttackAnimation: true });

        setTimeout(() => {
            if (this._destroyed) return;
            this.createProjectile(punkoPosition, facingRight, targets);
        }, delay);

        return true;
    }

    /**
     * @param {{ x: number, y: number }} punkoPosition
     * @param {boolean} facingRight
     * @param {object | object[]} targetZombieOrTargets - Single target or array of targets (one per volley shot)
     */
    createProjectile(punkoPosition, facingRight, targetZombieOrTargets) {
        const targets = Array.isArray(targetZombieOrTargets) ? targetZombieOrTargets : [targetZombieOrTargets];
        let startX, startY;
        if (this.getProjectileOrigin) {
            const origin = this.getProjectileOrigin(punkoPosition, facingRight);
            startX = origin.x;
            startY = origin.y;
        } else {
            const offset = this.getWeaponProjectileOffset(this.weaponType, facingRight);
            startX = punkoPosition.x + offset.x;
            startY = punkoPosition.y + offset.y;
        }

        const useVolley = this.volleyCount > 1 && this.weaponType === PunkoWeapon.normal && targets.length > 0;
        if (useVolley) {
            const arcLaterals = this.getSymmetricArcLaterals(this.volleyCount);
            const shotCount = Math.min(arcLaterals.length, targets.length);
            for (let i = 0; i < shotCount; i++) {
                const target = targets[i];
                if (!target?.spine) continue;
                const projectile = new MagicProjectile(this.scene, startX, startY, target, {
                    arcLateral: arcLaterals[i],
                    arcLateralRandomness: 0,
                });
                projectile.create();
                this.projectiles.push(projectile);
            }
        } else {
            const targetZombie = targets[0];
            if (!targetZombie?.spine) return;
            const ProjectileClass = this.getProjectileClass(this.weaponType);
            const projectile = new ProjectileClass(
                this.scene,
                startX,
                startY,
                targetZombie
            );
            projectile.create();
            this.projectiles.push(projectile);
        }
    }

    /**
     * Symmetric arc lateral offsets (pixels) for 1–4 shots: each shot curves differently toward the same target.
     * @param {number} count
     * @returns {number[]}
     */
    getSymmetricArcLaterals(count) {
        switch (count) {
            case 1:
                return [0];
            case 2:
                return [-35, 35];
            case 3:
                return [-40, 0, 40];
            case 4:
                return [-45, -15, 15, 45];
            default:
                return [0];
        }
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
                const cooldown = this.getWeaponCooldown(this.weaponType);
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
