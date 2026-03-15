// -------------------------------------------------
// VerticalShooter - Punko shoots straight up in a vertical line only (no target lock).
// Uses CollisionProjectile with direction up; damages enemies along the path.
// -------------------------------------------------

import { CollisionProjectile } from "./CollisionProjectile.js";
import { versionsConfig } from "../../config/game-config.js";
import { getPunkoBaseDamage } from "../../config/damage-config.js";

const PROJECTILE_ANIMATION_DELAY_MS = 50;
const COOLDOWN_MS_DEFAULT = versionsConfig.values?.punko?.cooldowns?.normal || 1000;

const DIRECTION_UP = { directionX: 0, directionY: -1 };

export class VerticalShooter {
    constructor(scene, enemyManager, callbacks = {}, params = {}) {
        this.scene = scene;
        this.enemyManager = enemyManager;
        this.onRequestShoot = callbacks.onRequestShoot || (() => { });
        this.getCooldownMs = callbacks.getCooldownMs || (() => null);
        this.getProjectileDamageFn = callbacks.getProjectileDamage || (() => null);
        this.getParallelShotsFn = callbacks.getParallelShots || (() => 1);
        this.getTraverseEnemiesFn = callbacks.getTraverseEnemies || (() => null);

        /** When true, the shot can hit multiple enemies; when false, it is destroyed on first hit. Default false. */
        this.traverseEnemies = params.traverseEnemies === true;

        this.shootTimer = 0;
        this.projectiles = [];
        this.pendingShotTimeouts = new Set();
        this._destroyed = false;
    }

    getProjectileDamage() {
        const callbackDamage = this.getProjectileDamageFn();
        if (Number.isFinite(callbackDamage) && callbackDamage > 0) {
            return callbackDamage;
        }
        return getPunkoBaseDamage();
    }

    getParallelShots() {
        const callbackParallel = this.getParallelShotsFn();
        if (Number.isFinite(callbackParallel) && callbackParallel > 0) {
            return Math.max(1, Math.min(3, Math.floor(callbackParallel)));
        }
        return 1;
    }

    shouldTraverseEnemies() {
        const callbackTraverse = this.getTraverseEnemiesFn();
        if (typeof callbackTraverse === "boolean") {
            return callbackTraverse;
        }
        return this.traverseEnemies;
    }

    /**
     * Fire one projectile straight up from punkoPosition.
     * @param {{ x: number, y: number }} punkoPosition
     */
    createProjectile(punkoPosition) {
        const projectileDamage = this.getProjectileDamage();
        const parallelShots = this.getParallelShots();
        const traverseEnemies = this.shouldTraverseEnemies();
        const spacingX = 24;
        for (let i = 0; i < parallelShots; i += 1) {
            const horizontalOffset = (i - (parallelShots - 1) / 2) * spacingX;
            const projectile = new CollisionProjectile(
                this.scene,
                punkoPosition.x + horizontalOffset,
                punkoPosition.y,
                DIRECTION_UP,
                this.enemyManager,
                {
                    damage: projectileDamage,
                    speed: 450,
                    traverseEnemies,
                    hitRadius: (versionsConfig.values?.punko?.hitRadius ?? 8) * 2,
                    enemyHitRadius: versionsConfig.values?.enemies?.hitRadius ?? 0,
                }
            );
            projectile.create();
            this.projectiles.push(projectile);
        }
    }

    getCooldown() {
        const callbackCooldown = this.getCooldownMs();
        if (Number.isFinite(callbackCooldown) && callbackCooldown > 0) {
            return callbackCooldown;
        }
        return COOLDOWN_MS_DEFAULT;
    }

    /**
     * Try to shoot (fire straight up). No target; always fires on cooldown when enabled.
     * @param {{ x: number, y: number }} punkoPosition
     * @returns {boolean} true if a shot was fired
     */
    tryShoot(punkoPosition) {
        this.onRequestShoot({ playAttackAnimation: true });

        const timeoutId = setTimeout(() => {
            this.pendingShotTimeouts.delete(timeoutId);
            if (this._destroyed) return;
            this.createProjectile(punkoPosition);
        }, PROJECTILE_ANIMATION_DELAY_MS);
        this.pendingShotTimeouts.add(timeoutId);

        return true;
    }

    /**
     * @param {number} delta - Time delta in milliseconds
     * @param {{ x: number, y: number }} punkoPosition
     * @param {boolean} shootingEnabled
     */
    update(delta, punkoPosition, shootingEnabled) {
        if (shootingEnabled) {
            this.shootTimer += delta;
            const cooldown = this.getCooldown();
            if (this.shootTimer >= cooldown) {
                this.tryShoot(punkoPosition);
                this.shootTimer = 0;
            }
        } else {
            this.shootTimer = 0;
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
        this.projectiles.forEach((p) => p.destroy());
        this.projectiles = [];
    }
}
