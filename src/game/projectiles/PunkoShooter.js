// -------------------------------------------------
// PunkoShooter - Punko's shotgun: single target, ShotgunProjectile.
// Picks closest/locked enemy, requests facing + attack animation via callback.
// -------------------------------------------------

import { ShotgunProjectile } from "./ShotgunProjectile.js";
import { versionsConfig } from "../../config/game-config.js";

const SHOTGUN_OFFSET_X = 2;
const SHOTGUN_OFFSET_Y = -35;
const PROJECTILE_ANIMATION_DELAY_MS = 105;
const COOLDOWN_MS_DEFAULT = versionsConfig.values?.punko?.cooldowns?.shotgun || 1000;

export class PunkoShooter {
    constructor(scene, enemyManager, callbacks = {}) {
        this.scene = scene;
        this.enemyManager = enemyManager;
        this.onRequestShoot = callbacks.onRequestShoot || (() => {});
        this.getCooldownMs = callbacks.getCooldownMs || (() => COOLDOWN_MS_DEFAULT);

        this.currentTarget = null;
        this.shootTimer = 0;
        this.projectiles = [];
        this._destroyed = false;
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
            return false;
        }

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
        if (!targetZombie?.spine) return false;

        const shotDx = targetZombie.spine.x - punkoPosition.x;
        const facingRight = shotDx >= 0;

        this.onRequestShoot({ facingRight, playAttackAnimation: true });

        setTimeout(() => {
            if (this._destroyed) return;
            this.createProjectile(punkoPosition, facingRight, targetZombie);
        }, PROJECTILE_ANIMATION_DELAY_MS);

        return true;
    }

    /**
     * @param {{ x: number, y: number }} punkoPosition
     * @param {boolean} facingRight
     * @param {object} targetZombie
     */
    createProjectile(punkoPosition, facingRight, targetZombie) {
        const offsetX = facingRight ? -SHOTGUN_OFFSET_X : SHOTGUN_OFFSET_X;
        const startX = punkoPosition.x + offsetX;
        const startY = punkoPosition.y + SHOTGUN_OFFSET_Y;

        const projectile = new ShotgunProjectile(this.scene, startX, startY, targetZombie);
        projectile.create();
        this.projectiles.push(projectile);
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
                if (this.shootTimer >= this.getCooldownMs()) {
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
